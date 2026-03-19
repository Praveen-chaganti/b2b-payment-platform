import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle, Loader, Download, RefreshCw, Zap, Globe, TrendingUp, BarChart3 } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { API_BASE_URL, useAuth } from '../context/AuthContext'

export default function SettlementDashboard() {
  const navigate = useNavigate()
  const { success, error: showError } = useToast()
  const { user } = useAuth()

  const [activeTab, setActiveTab] = useState('batch') // batch, ach, wire, rtp, swift
  const [payments, setPayments] = useState([])
  const [selectedPayments, setSelectedPayments] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [filterStatus, setFilterStatus] = useState('processing')
  const [batchInfo, setBatchInfo] = useState(null)
  const [results, setResults] = useState(null)

  // NACHA Download State
  const [nacharStartDate, setNacharStartDate] = useState('')
  const [nacharEndDate, setNacharEndDate] = useState('')
  const [nacharFormat, setNacharFormat] = useState('nacha')
  const [nacharLoading, setNacharLoading] = useState(false)

  // Tab configuration
  const tabs = [
    { id: 'batch', label: 'All Settlements', icon: BarChart3, color: '#667eea' },
    { id: 'ach', label: 'ACH', icon: CheckCircle, color: '#667eea', desc: 'Next business day' },
    { id: 'wire', label: 'Wire Transfer', icon: TrendingUp, color: '#3b82f6', desc: 'Same-day / 2-3 days' },
    { id: 'rtp', label: 'Real-Time (RTP)', icon: Zap, color: '#f59e0b', desc: 'Instant settlement' },
    { id: 'swift', label: 'SWIFT', icon: Globe, color: '#10b981', desc: 'International' }
  ]

  // Fetch payments based on active tab
  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('token')

        console.log('🔍 SettlementDashboard - Checking token...')
        console.log('   Token from localStorage:', !!token)
        console.log('   Token length:', token?.length)
        console.log('   localStorage keys:', Object.keys(localStorage))
        console.log('   user from context:', user)

        if (!token) {
          console.error('❌ No token found in localStorage!')
          showError('No authentication token found. Please log in again.')
          navigate('/login')
          return
        }

        let url = `${API_BASE_URL}/api/v1/payments?status=${filterStatus}&limit=100`

        if (activeTab !== 'batch') {
          url += `&type=${activeTab === 'wire' ? 'wire' : activeTab === 'swift' ? 'swift' : activeTab === 'rtp' ? 'rtp' : 'ach'}`
        }

        console.log('✅ Token found, fetching payments from:', url)

        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        console.log('Response status:', response.status)

        if (response.ok) {
          const data = await response.json()
          let tabPayments = data.items || []

          // Only show payments that are ready for settlement (NOT awaiting approval or already settled)
          const settleable_statuses = ['processing', 'created']
          tabPayments = tabPayments.filter(p => settleable_statuses.includes(p.status))

          // Filter by status if specified
          if (filterStatus !== 'all') {
            tabPayments = tabPayments.filter(p => p.status === filterStatus)
          }

          // Filter by payment type if needed
          if (activeTab !== 'batch') {
            const typeMap = {
              'ach': 'ach',
              'wire': 'wire',
              'rtp': 'rtp',
              'swift': 'swift'
            }
            tabPayments = tabPayments.filter(p => p.payment_type === typeMap[activeTab])
          }

          setPayments(tabPayments)
          setSelectedPayments(new Set())

          // Calculate batch info
          if (tabPayments.length > 0) {
            const totalAmount = tabPayments.reduce((sum, p) => sum + (p.amount || 0), 0)
            const batchData = {
              totalPayments: tabPayments.length,
              totalAmount,
              processingCount: tabPayments.filter(p => p.status === 'processing').length,
              settledCount: tabPayments.filter(p => p.status === 'settled').length
            }

            // Add type-specific info
            if (activeTab === 'wire') {
              batchData.fedwireCount = tabPayments.filter(p => p.wire_type === 'fedwire').length
              batchData.swiftCount = tabPayments.filter(p => p.wire_type === 'swift').length
            } else if (activeTab === 'swift') {
              batchData.countries = [...new Set(tabPayments.map(p => p.payee_country))].length
              batchData.currenciesCount = [...new Set(tabPayments.map(p => p.currency))].length
            }

            setBatchInfo(batchData)
          }
        } else if (response.status === 401) {
          console.error('Unauthorized (401) - Token may be expired')
          showError('Authentication expired. Please log in again.')
          navigate('/login')
        } else {
          const errorData = await response.json().catch(() => ({}))
          console.error('API error:', response.status, errorData)
          showError(`Failed to load ${activeTab} payments: ${response.statusText}`)
        }
      } catch (err) {
        console.error('Error fetching payments:', err)
        showError(`Error loading ${activeTab} payments: ${err.message}`)
      } finally {
        setLoading(false)
      }
    }

    fetchPayments()
  }, [filterStatus, activeTab, navigate, showError])

  const toggleSelectPayment = (paymentId) => {
    const newSelected = new Set(selectedPayments)
    if (newSelected.has(paymentId)) {
      newSelected.delete(paymentId)
    } else {
      newSelected.add(paymentId)
    }
    setSelectedPayments(newSelected)
  }

  const toggleSelectAll = () => {
    if (selectedPayments.size === payments.length) {
      setSelectedPayments(new Set())
    } else {
      setSelectedPayments(new Set(payments.map(p => p.transaction_id)))
    }
  }

  const handleProcessPayments = async () => {
    if (selectedPayments.size === 0) {
      showError(`Please select at least one ${activeTab} payment`)
      return
    }

    try {
      setSubmitting(true)
      const token = localStorage.getItem('token')

      if (!token) {
        showError('Authentication token not found. Please log in again.')
        navigate('/login')
        return
      }

      const paymentIds = Array.from(selectedPayments)

      // Send payment IDs in request body instead of query parameters
      const response = await fetch(`${API_BASE_URL}/api/v1/settlements/batch/process`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          payment_ids: paymentIds,
          status_filter: filterStatus
        })
      })

      if (response.ok) {
        const data = await response.json()
        setResults(data)
        success(`${activeTab.toUpperCase()} payments processed! ${data.successful} settled`)
        setSelectedPayments(new Set())
      } else if (response.status === 401) {
        showError('Authentication expired. Please log in again.')
        navigate('/login')
      } else {
        const errorData = await response.json().catch(() => ({}))
        showError(`Failed to process ${activeTab} payments: ${response.statusText}`)
      }
    } catch (err) {
      console.error('Error processing payments:', err)
      showError(`Error processing ${activeTab} payments: ${err.message}`)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDownloadNACHAReport = async () => {
    if (!nacharStartDate || !nacharEndDate) {
      showError('Please select both start and end dates')
      return
    }

    if (new Date(nacharStartDate) > new Date(nacharEndDate)) {
      showError('Start date must be before end date')
      return
    }

    try {
      setNacharLoading(true)
      const token = localStorage.getItem('token')

      if (!token) {
        showError('Authentication token not found. Please log in again.')
        navigate('/login')
        return
      }

      const url = `${API_BASE_URL}/api/v1/settlements/nacha-report?start_date=${nacharStartDate}&end_date=${nacharEndDate}&format=${nacharFormat}`

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        if (nacharFormat === 'json') {
          // For JSON preview, display the summary
          const data = await response.json()
          console.log('NACHA Report Summary:', data)
          success(`Found ${data.total_payments} settled ACH payments (${data.total_amount.toFixed(2)} ${data.currency})`)
        } else {
          // For NACHA file download
          const blob = await response.blob()
          const url = window.URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `NACHA_${nacharStartDate}_to_${nacharEndDate}.txt`
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          window.URL.revokeObjectURL(url)
          success('NACHA file downloaded successfully')
        }
      } else if (response.status === 401) {
        showError('Authentication expired. Please log in again.')
        navigate('/login')
      } else if (response.status === 400) {
        const errorData = await response.json().catch(() => ({}))
        showError(errorData.detail || 'No settled ACH payments found for this date range')
      } else {
        showError(`Failed to download NACHA file: ${response.statusText}`)
      }
    } catch (err) {
      console.error('Error downloading NACHA report:', err)
      showError(`Error downloading NACHA report: ${err.message}`)
    } finally {
      setNacharLoading(false)
    }
  }

  const downloadNACHAFile = async () => {
    if (activeTab !== 'ach') return

    try {
      const token = localStorage.getItem('token')

      if (!token) {
        showError('Authentication token not found. Please log in again.')
        navigate('/login')
        return
      }

      const paymentIds = Array.from(selectedPayments)

      const response = await fetch(`${API_BASE_URL}/api/v1/settlements/ach/nacha-export`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ payment_ids: paymentIds })
      })

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `ach-batch-${new Date().toISOString().split('T')[0]}.txt`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        success('NACHA file downloaded')
      } else if (response.status === 401) {
        showError('Authentication expired. Please log in again.')
        navigate('/login')
      } else {
        showError('Failed to download NACHA file')
      }
    } catch (err) {
      console.error('Error downloading NACHA file:', err)
      showError(`Failed to download NACHA file: ${err.message}`)
    }
  }

  const totalAmount = Array.from(selectedPayments).reduce((sum, id) => {
    const payment = payments.find(p => p.transaction_id === id)
    return sum + (payment?.amount || 0)
  }, 0)

  const getTabDescription = () => {
    const descriptions = {
      batch: 'Process all payment types together',
      ach: 'ACH transfers settle next business day',
      wire: 'Fedwire (same-day) or SWIFT (2-3 days)',
      rtp: 'Instant settlement via FedNow - available 24/7',
      swift: 'International transfers to 200+ countries'
    }
    return descriptions[activeTab]
  }

  const currentTab = tabs.find(t => t.id === activeTab)

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Settlement Dashboard</h1>
          <p>Manage all payment settlement types in one place</p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="card" style={{ marginBottom: '24px', padding: '0' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: '0',
          borderBottom: '1px solid #e5e7eb'
        }}>
          {tabs.map((tab) => {
            const TabIcon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id)
                  setResults(null)
                }}
                style={{
                  padding: '16px',
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  borderBottom: isActive ? `3px solid ${tab.color}` : '3px solid transparent',
                  textAlign: 'center',
                  transition: 'all 0.3s ease'
                }}
                className="settlement-tab"
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                  <TabIcon size={20} style={{ color: isActive ? tab.color : '#9ca3af' }} />
                  <div>
                    <div style={{
                      fontSize: '13px',
                      fontWeight: isActive ? '600' : '500',
                      color: isActive ? tab.color : '#6b7280'
                    }}>
                      {tab.label}
                    </div>
                    {tab.desc && (
                      <div style={{
                        fontSize: '11px',
                        color: '#9ca3af',
                        marginTop: '2px'
                      }}>
                        {tab.desc}
                      </div>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab Description */}
      <div className="card" style={{
        marginBottom: '24px',
        backgroundColor: activeTab === 'rtp' ? '#fef3c7' : activeTab === 'swift' ? '#f0fdf4' : activeTab === 'ach' ? '#dbeafe' : '#f3f4f6',
        borderLeft: `4px solid ${currentTab?.color || '#667eea'}`
      }}>
        <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          {currentTab && <currentTab.icon size={20} style={{ color: currentTab.color, flexShrink: 0 }} />}
          <p style={{ margin: '0', fontSize: '14px', color: '#374151' }}>
            {getTabDescription()}
          </p>
        </div>
      </div>

      {/* NACHA Report Download (ACH Only) */}
      {activeTab === 'ach' && (
        <div className="card" style={{ marginBottom: '24px', backgroundColor: '#f0f9ff', borderLeft: '4px solid #0284c7' }}>
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Download size={20} style={{ color: '#0284c7' }} />
              <h3 style={{ margin: '0' }}>Download NACHA Report</h3>
            </div>
            <p style={{ margin: '4px 0 0 28px', fontSize: '12px', color: '#64748b' }}>
              Export settled ACH payments as NACHA file for bank submission
            </p>
          </div>

          <div style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', alignItems: 'flex-end' }}>
            {/* Start Date */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '6px', color: '#374151' }}>
                Start Date
              </label>
              <input
                type="date"
                value={nacharStartDate}
                onChange={(e) => setNacharStartDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* End Date */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '6px', color: '#374151' }}>
                End Date
              </label>
              <input
                type="date"
                value={nacharEndDate}
                onChange={(e) => setNacharEndDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Format Selection */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '6px', color: '#374151' }}>
                Format
              </label>
              <select
                value={nacharFormat}
                onChange={(e) => setNacharFormat(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxSizing: 'border-box'
                }}
              >
                <option value="nacha">NACHA File (.txt)</option>
                <option value="json">JSON Preview</option>
              </select>
            </div>

            {/* Download Button */}
            <div>
              <button
                onClick={handleDownloadNACHAReport}
                disabled={nacharLoading || !nacharStartDate || !nacharEndDate}
                style={{
                  width: '100%',
                  padding: '8px 16px',
                  backgroundColor: !nacharStartDate || !nacharEndDate ? '#e5e7eb' : '#0284c7',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: !nacharStartDate || !nacharEndDate || nacharLoading ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                {nacharLoading ? <Loader size={16} className="animate-spin" /> : <Download size={16} />}
                {nacharLoading ? 'Generating...' : 'Download'}
              </button>
            </div>
          </div>

          <div style={{ padding: '0 16px 16px', fontSize: '12px', color: '#6b7280' }}>
            💡 <strong>Tip:</strong> Select a date range to download settled ACH payments as a NACHA-formatted file for bank submission, or preview as JSON.
          </div>
        </div>
      )}

      {/* Batch Info Cards */}
      {batchInfo && (
        <div className="stats-grid" style={{ marginBottom: '24px' }}>
          <div className="stat-card">
            <div className="stat-label">Total Payments</div>
            <div className="stat-value">{batchInfo.totalPayments}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Amount</div>
            <div className="stat-value">${batchInfo.totalAmount.toFixed(2)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Ready to Settle</div>
            <div className="stat-value">{batchInfo.processingCount}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Already Settled</div>
            <div className="stat-value">{batchInfo.settledCount}</div>
          </div>
          {activeTab === 'wire' && (
            <>
              <div className="stat-card">
                <div className="stat-label">Fedwire</div>
                <div className="stat-value">{batchInfo.fedwireCount}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">SWIFT</div>
                <div className="stat-value">{batchInfo.swiftCount}</div>
              </div>
            </>
          )}
          {activeTab === 'swift' && (
            <>
              <div className="stat-card">
                <div className="stat-label">Countries</div>
                <div className="stat-value">{batchInfo.countries}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Currencies</div>
                <div className="stat-value">{batchInfo.currenciesCount}</div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Filters and Actions */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <label>Filter by Status:</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{
                padding: '8px 12px',
                border: '1px solid #e5e7eb',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            >
              <option value="processing">Processing (Ready to Settle)</option>
              <option value="created">Created (Ready to Settle)</option>
              <option value="all">All Ready to Settle</option>
            </select>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="card-actions" style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
          {activeTab === 'ach' && (
            <button
              onClick={downloadNACHAFile}
              disabled={true}
              title="NACHA export coming soon"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 16px',
                backgroundColor: '#d1d5db',
                color: '#9ca3af',
                border: 'none',
                borderRadius: '6px',
                cursor: 'not-allowed',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              <Download size={16} />
              Download NACHA File (Coming Soon)
            </button>
          )}
          <button
            onClick={handleProcessPayments}
            disabled={selectedPayments.size === 0 || submitting}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 16px',
              backgroundColor: selectedPayments.size === 0 ? '#d1d5db' : currentTab?.color || '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: selectedPayments.size === 0 ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            {submitting ? <Loader size={16} className="animate-spin" /> : <CheckCircle size={16} />}
            Process ({selectedPayments.size})
          </button>
        </div>
      </div>

      {/* Results Dashboard */}
      {results && (
        <div className="card" style={{ marginBottom: '24px', backgroundColor: '#f0fdf4', borderLeft: '4px solid #10b981' }}>
          <div className="card-header">
            <h3>Settlement Results</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', padding: '16px' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#10b981' }}>{results.successful}</div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>Successfully Processed</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#ef4444' }}>{results.failed}</div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>Failed</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#6366f1' }}>{results.total}</div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>Total Processed</div>
            </div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="card">
          <div style={{ padding: '32px', textAlign: 'center' }}>
            <Loader size={32} className="animate-spin" style={{ margin: '0 auto 16px' }} />
            <p style={{ color: '#6b7280' }}>Loading {activeTab} payments...</p>
          </div>
        </div>
      ) : (
        /* Payments Table */
        <div className="card">
          <div className="card-header">
            <h3>{currentTab?.label} Payments</h3>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={selectedPayments.size === payments.length && payments.length > 0}
                onChange={toggleSelectAll}
                style={{ cursor: 'pointer' }}
              />
              <span style={{ fontSize: '14px' }}>Select All ({selectedPayments.size}/{payments.length})</span>
            </label>
          </div>

          {payments.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
              No {currentTab?.label.toLowerCase()} payments found
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Select</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Transaction ID</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Type</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Payee</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Amount</th>
                  {(activeTab === 'wire' || activeTab === 'batch') && <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Country/Region</th>}
                  {(activeTab === 'swift' || activeTab === 'batch') && <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Currency</th>}
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Status</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Created</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.transaction_id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <td style={{ padding: '12px' }}>
                      <input
                        type="checkbox"
                        checked={selectedPayments.has(payment.transaction_id)}
                        onChange={() => toggleSelectPayment(payment.transaction_id)}
                        style={{ cursor: 'pointer' }}
                      />
                    </td>
                    <td style={{ padding: '12px', fontSize: '13px', fontWeight: '500' }}>{payment.transaction_id?.slice(0, 8)}</td>
                    <td style={{ padding: '12px', fontSize: '12px' }}>
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        backgroundColor:
                          payment.payment_type === 'ach' ? '#dbeafe' :
                          payment.payment_type === 'wire' ? '#bfdbfe' :
                          payment.payment_type === 'rtp' ? '#fef3c7' :
                          '#d1fae5',
                        color:
                          payment.payment_type === 'ach' ? '#1e40af' :
                          payment.payment_type === 'wire' ? '#0c4a6e' :
                          payment.payment_type === 'rtp' ? '#92400e' :
                          '#065f46',
                        fontWeight: '500',
                        fontSize: '11px'
                      }}>
                        {payment.payment_type?.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '12px', fontSize: '13px' }}>{payment.payee_name || 'N/A'}</td>
                    <td style={{ padding: '12px', fontSize: '13px', fontWeight: '600' }}>${payment.amount.toFixed(2)}</td>
                    {(activeTab === 'wire' || activeTab === 'batch') && (
                      <td style={{ padding: '12px', fontSize: '13px' }}>{payment.payee_country || 'USA'}</td>
                    )}
                    {(activeTab === 'swift' || activeTab === 'batch') && (
                      <td style={{ padding: '12px', fontSize: '13px' }}>{payment.currency || 'USD'}</td>
                    )}
                    <td style={{ padding: '12px', fontSize: '12px' }}>
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        backgroundColor: payment.status === 'settled' ? '#d1fae5' : payment.status === 'processing' ? '#bfdbfe' : '#fee2e2',
                        color: payment.status === 'settled' ? '#065f46' : payment.status === 'processing' ? '#1e40af' : '#7f1d1d'
                      }}>
                        {payment.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px', fontSize: '13px', color: '#6b7280' }}>
                      {new Date(payment.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Selection Summary */}
          {selectedPayments.size > 0 && (
            <div style={{
              padding: '16px',
              backgroundColor: '#f3f4f6',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ fontSize: '14px', color: '#374151' }}>
                <strong>{selectedPayments.size} payments selected</strong> - Total: <strong>${totalAmount.toFixed(2)}</strong>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
