import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle, Loader, Globe, TrendingUp } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { API_BASE_URL } from '../context/AuthContext'

export default function WireSettlements() {
  const navigate = useNavigate()
  const { success, error: showError } = useToast()

  const [payments, setPayments] = useState([])
  const [selectedPayments, setSelectedPayments] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [wireType, setWireType] = useState('fedwire') // fedwire or swift
  const [filterStatus, setFilterStatus] = useState('processing')
  const [batchInfo, setBatchInfo] = useState(null)
  const [results, setResults] = useState(null)

  // Fetch Wire payments ready for settlement
  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('access_token')

        const url = `${API_BASE_URL}/api/v1/payments?type=wire&wire_type=${wireType}&status=${filterStatus}&limit=100`
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const data = await response.json()
          const wirePayments = (data.items || []).filter(p => p.payment_type === 'wire')
          setPayments(wirePayments)
          setSelectedPayments(new Set())

          // Calculate batch info
          if (wirePayments.length > 0) {
            const totalAmount = wirePayments.reduce((sum, p) => sum + (p.amount || 0), 0)
            setBatchInfo({
              totalPayments: wirePayments.length,
              totalAmount,
              processingCount: wirePayments.filter(p => p.status === 'processing').length,
              settledCount: wirePayments.filter(p => p.status === 'settled').length,
              domesticCount: wirePayments.filter(p => p.wire_type === 'fedwire').length,
              internationalCount: wirePayments.filter(p => p.wire_type === 'swift').length
            })
          }
        } else {
          showError('Failed to load Wire payments')
        }
      } catch (err) {
        console.error('Error fetching Wire payments:', err)
        showError('Error loading Wire payments')
      } finally {
        setLoading(false)
      }
    }

    fetchPayments()
  }, [filterStatus, wireType])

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
      setSelectedPayments(new Set(payments.map(p => p.payment_id)))
    }
  }

  const handleProcessWires = async () => {
    if (selectedPayments.size === 0) {
      showError('Please select at least one wire transfer')
      return
    }

    try {
      setSubmitting(true)
      const token = localStorage.getItem('access_token')
      const paymentIds = Array.from(selectedPayments)

      const response = await fetch(`${API_BASE_URL}/api/v1/settlements/batch/process`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          payment_ids: paymentIds,
          settlement_type: 'wire'
        })
      })

      if (response.ok) {
        const data = await response.json()
        setResults(data)
        success(`Wire transfers processed! ${data.successful} transfers completed`)
        setSelectedPayments(new Set())
      } else {
        showError('Failed to process wire transfers')
      }
    } catch (err) {
      console.error('Error processing wires:', err)
      showError('Error processing wire transfers')
    } finally {
      setSubmitting(false)
    }
  }

  const totalAmount = Array.from(selectedPayments).reduce((sum, id) => {
    const payment = payments.find(p => p.payment_id === id)
    return sum + (payment?.amount || 0)
  }, 0)

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-state">
          <Loader size={32} className="animate-spin" />
          <p>Loading wire transfers...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Wire Transfer Settlement</h1>
          <p>Process domestic and international wire transfers</p>
        </div>
      </div>

      {/* Wire Type Tabs */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid #e5e7eb' }}>
          <button
            onClick={() => setWireType('fedwire')}
            style={{
              padding: '12px 20px',
              borderBottom: wireType === 'fedwire' ? '3px solid #3b82f6' : 'none',
              color: wireType === 'fedwire' ? '#3b82f6' : '#6b7280',
              fontWeight: wireType === 'fedwire' ? '600' : '500',
              cursor: 'pointer',
              backgroundColor: 'transparent',
              border: 'none',
              fontSize: '14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={16} />
              Fedwire (Domestic)
            </div>
          </button>
          <button
            onClick={() => setWireType('swift')}
            style={{
              padding: '12px 20px',
              borderBottom: wireType === 'swift' ? '3px solid #3b82f6' : 'none',
              color: wireType === 'swift' ? '#3b82f6' : '#6b7280',
              fontWeight: wireType === 'swift' ? '600' : '500',
              cursor: 'pointer',
              backgroundColor: 'transparent',
              border: 'none',
              fontSize: '14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Globe size={16} />
              SWIFT (International)
            </div>
          </button>
        </div>
      </div>

      {/* Batch Info Cards */}
      {batchInfo && (
        <div className="stats-grid" style={{ marginBottom: '24px' }}>
          <div className="stat-card">
            <div className="stat-label">Total Wire Transfers</div>
            <div className="stat-value">{batchInfo.totalPayments}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Amount</div>
            <div className="stat-value">${(batchInfo.totalAmount / 100).toFixed(2)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Ready to Process</div>
            <div className="stat-value">{batchInfo.processingCount}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Already Settled</div>
            <div className="stat-value">{batchInfo.settledCount}</div>
          </div>
        </div>
      )}

      {/* Wire Type Information */}
      <div className="card" style={{ marginBottom: '24px', backgroundColor: wireType === 'fedwire' ? '#eff6ff' : '#f0fdf4', borderLeft: `4px solid ${wireType === 'fedwire' ? '#3b82f6' : '#10b981'}` }}>
        <div style={{ padding: '16px' }}>
          {wireType === 'fedwire' ? (
            <div>
              <h4 style={{ margin: '0 0 8px 0', color: '#1e40af' }}>Fedwire Transfer</h4>
              <p style={{ margin: '0', fontSize: '13px', color: '#1e40af' }}>
                Same-day domestic funds transfer via Federal Reserve. Settlement typically occurs within hours.
              </p>
            </div>
          ) : (
            <div>
              <h4 style={{ margin: '0 0 8px 0', color: '#065f46' }}>SWIFT Transfer</h4>
              <p style={{ margin: '0', fontSize: '13px', color: '#065f46' }}>
                International wire transfer. Settlement typically occurs within 2-3 business days depending on destination country.
              </p>
            </div>
          )}
        </div>
      </div>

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
              <option value="processing">Processing</option>
              <option value="settled">Settled</option>
              <option value="failed">Failed</option>
              <option value="all">All</option>
            </select>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="card-actions" style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
          <button
            onClick={handleProcessWires}
            disabled={selectedPayments.size === 0 || submitting}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 16px',
              backgroundColor: selectedPayments.size === 0 ? '#d1d5db' : '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: selectedPayments.size === 0 ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            {submitting ? <Loader size={16} className="animate-spin" /> : <CheckCircle size={16} />}
            Process Wires ({selectedPayments.size})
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

      {/* Payments Table */}
      <div className="card">
        <div className="card-header">
          <h3>{wireType === 'fedwire' ? 'Fedwire' : 'SWIFT'} Transfers</h3>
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
            No {wireType === 'fedwire' ? 'Fedwire' : 'SWIFT'} transfers found
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Select</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Transaction ID</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Payee</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Country</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Amount</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Currency</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Status</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.payment_id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: '12px' }}>
                    <input
                      type="checkbox"
                      checked={selectedPayments.has(payment.payment_id)}
                      onChange={() => toggleSelectPayment(payment.payment_id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ padding: '12px', fontSize: '13px', fontWeight: '500' }}>{payment.payment_id?.slice(0, 8)}</td>
                  <td style={{ padding: '12px', fontSize: '13px' }}>{payment.payee_name || 'N/A'}</td>
                  <td style={{ padding: '12px', fontSize: '13px' }}>{payment.payee_country || 'USA'}</td>
                  <td style={{ padding: '12px', fontSize: '13px', fontWeight: '600' }}>${(payment.amount / 100).toFixed(2)}</td>
                  <td style={{ padding: '12px', fontSize: '13px' }}>{payment.currency || 'USD'}</td>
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
              <strong>{selectedPayments.size} wires selected</strong> - Total: <strong>${(totalAmount / 100).toFixed(2)}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
