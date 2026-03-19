import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle, Loader, Zap, Clock } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { API_BASE_URL } from '../context/AuthContext'

export default function RTPSettlements() {
  const navigate = useNavigate()
  const { success, error: showError } = useToast()

  const [payments, setPayments] = useState([])
  const [selectedPayments, setSelectedPayments] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [filterStatus, setFilterStatus] = useState('processing')
  const [batchInfo, setBatchInfo] = useState(null)
  const [results, setResults] = useState(null)

  // Fetch RTP payments ready for settlement
  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('access_token')

        const url = `${API_BASE_URL}/api/v1/payments?type=rtp&status=${filterStatus}&limit=100`
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const data = await response.json()
          const rtpPayments = (data.items || []).filter(p => p.payment_type === 'rtp')
          setPayments(rtpPayments)
          setSelectedPayments(new Set())

          // Calculate batch info
          if (rtpPayments.length > 0) {
            const totalAmount = rtpPayments.reduce((sum, p) => sum + (p.amount || 0), 0)
            setBatchInfo({
              totalPayments: rtpPayments.length,
              totalAmount,
              processingCount: rtpPayments.filter(p => p.status === 'processing').length,
              settledCount: rtpPayments.filter(p => p.status === 'settled').length,
              averageAmount: Math.round(totalAmount / rtpPayments.length)
            })
          }
        } else {
          showError('Failed to load RTP payments')
        }
      } catch (err) {
        console.error('Error fetching RTP payments:', err)
        showError('Error loading RTP payments')
      } finally {
        setLoading(false)
      }
    }

    fetchPayments()
  }, [filterStatus])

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

  const handleProcessRTP = async () => {
    if (selectedPayments.size === 0) {
      showError('Please select at least one RTP payment')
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
          settlement_type: 'rtp'
        })
      })

      if (response.ok) {
        const data = await response.json()
        setResults(data)
        success(`RTP payments processed! ${data.successful} payments settled instantly`)
        setSelectedPayments(new Set())
      } else {
        showError('Failed to process RTP payments')
      }
    } catch (err) {
      console.error('Error processing RTP:', err)
      showError('Error processing RTP payments')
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
          <p>Loading RTP payments...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Real-Time Payment (RTP) Settlement</h1>
          <p>Instant domestic payments via FedNow - settle in seconds</p>
        </div>
      </div>

      {/* Batch Info Cards */}
      {batchInfo && (
        <div className="stats-grid" style={{ marginBottom: '24px' }}>
          <div className="stat-card">
            <div className="stat-label">Total RTP Payments</div>
            <div className="stat-value">{batchInfo.totalPayments}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Amount</div>
            <div className="stat-value">${(batchInfo.totalAmount / 100).toFixed(2)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Ready to Settle</div>
            <div className="stat-value">{batchInfo.processingCount}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Already Settled</div>
            <div className="stat-value">{batchInfo.settledCount}</div>
          </div>
        </div>
      )}

      {/* RTP Information */}
      <div className="card" style={{ marginBottom: '24px', backgroundColor: '#fef3c7', borderLeft: '4px solid #f59e0b' }}>
        <div style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
            <Zap size={20} style={{ color: '#d97706', marginTop: '2px', flexShrink: 0 }} />
            <div>
              <h4 style={{ margin: '0 0 8px 0', color: '#92400e' }}>FedNow Real-Time Payment</h4>
              <p style={{ margin: '0', fontSize: '13px', color: '#92400e' }}>
                Instant funds transfer available 24/7/365. Recipient receives funds within seconds. Available for amounts up to $500,000 per transfer.
              </p>
            </div>
          </div>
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
            onClick={handleProcessRTP}
            disabled={selectedPayments.size === 0 || submitting}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 16px',
              backgroundColor: selectedPayments.size === 0 ? '#d1d5db' : '#f59e0b',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: selectedPayments.size === 0 ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            {submitting ? <Loader size={16} className="animate-spin" /> : <Zap size={16} />}
            Settle Instantly ({selectedPayments.size})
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
              <div style={{ fontSize: '12px', color: '#6b7280' }}>Successfully Settled</div>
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
          {results.successful > 0 && (
            <div style={{ padding: '12px', backgroundColor: '#d1fae5', borderRadius: '6px', margin: '12px', textAlign: 'center', fontSize: '13px', color: '#065f46', fontWeight: '500' }}>
              <Zap size={16} style={{ display: 'inline-block', marginRight: '8px' }} />
              All payments settled instantly! Recipients have received their funds.
            </div>
          )}
        </div>
      )}

      {/* Payments Table */}
      <div className="card">
        <div className="card-header">
          <h3>RTP Payments (FedNow)</h3>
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
            No RTP payments found
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Select</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Transaction ID</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Payee</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Amount</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Account #</th>
                <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '13px' }}>Bank</th>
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
                  <td style={{ padding: '12px', fontSize: '13px', fontWeight: '600' }}>${(payment.amount / 100).toFixed(2)}</td>
                  <td style={{ padding: '12px', fontSize: '13px' }}>...{payment.account_number?.slice(-4) || 'N/A'}</td>
                  <td style={{ padding: '12px', fontSize: '13px' }}>{payment.bank_name || 'N/A'}</td>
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
              <strong>{selectedPayments.size} payments selected</strong> - Total: <strong>${(totalAmount / 100).toFixed(2)}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
