import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle, Loader, Plus } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { API_BASE_URL } from '../context/AuthContext'

export default function AdminBatchSettlement() {
  const navigate = useNavigate()
  const { success, error: showError } = useToast()

  const [payments, setPayments] = useState([])
  const [selectedPayments, setSelectedPayments] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [filterStatus, setFilterStatus] = useState('processing')
  const [results, setResults] = useState(null)

  // Fetch payments ready for settlement
  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('access_token')

        const url = `${API_BASE_URL}/api/v1/payments?status=${filterStatus}&limit=100`
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const data = await response.json()
          setPayments(data.items || [])
          setSelectedPayments(new Set())
        } else {
          showError('Failed to load payments')
        }
      } catch (err) {
        console.error('Error fetching payments:', err)
        showError('Error loading payments')
      } finally {
        setLoading(false)
      }
    }

    fetchPayments()
  }, [filterStatus])

  // Toggle payment selection
  const togglePaymentSelection = (paymentId) => {
    const newSelected = new Set(selectedPayments)
    if (newSelected.has(paymentId)) {
      newSelected.delete(paymentId)
    } else {
      newSelected.add(paymentId)
    }
    setSelectedPayments(newSelected)
  }

  // Select all payments
  const selectAll = () => {
    if (selectedPayments.size === payments.length) {
      setSelectedPayments(new Set())
    } else {
      setSelectedPayments(new Set(payments.map(p => p.transaction_id)))
    }
  }

  // Process batch settlement
  const handleBatchSettlement = async () => {
    if (selectedPayments.size === 0) {
      showError('Please select at least one payment')
      return
    }

    try {
      setSubmitting(true)
      const token = localStorage.getItem('access_token')

      const response = await fetch(`${API_BASE_URL}/api/v1/settlements/batch/process`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          payment_ids: Array.from(selectedPayments)
        })
      })

      if (response.ok) {
        const data = await response.json()
        setResults(data)
        success(`Batch settlement complete: ${data.successful} successful, ${data.failed} failed`)

        // Refresh payments list
        setTimeout(() => {
          setSelectedPayments(new Set())
          // Trigger refresh
          setFilterStatus('processing')
        }, 2000)
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to process batch settlement')
      }
    } catch (err) {
      console.error('Error processing batch:', err)
      showError('Error processing batch settlement')
    } finally {
      setSubmitting(false)
    }
  }

  // Format currency
  const formatCurrency = (amount, currency = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency
    }).format(amount)
  }

  // Format date
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString()
  }

  // Get payment type badge color
  const getPaymentTypeColor = (type) => {
    const colors = {
      'ach': '#667eea',
      'wire': '#10b981',
      'rtp': '#f59e0b',
      'swift': '#8b5cf6'
    }
    return colors[type?.toLowerCase()] || '#6b7280'
  }

  if (loading && payments.length === 0) {
    return (
      <div style={{ padding: '2rem' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '400px',
          gap: '1rem',
          color: '#667eea'
        }}>
          <Loader size={24} style={{ animation: 'spin 1s linear infinite' }} />
          <span>Loading payments...</span>
        </div>
      </div>
    )
  }

  return (
      <div style={{ padding: '2rem' }}>
        {/* Header */}
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{
            fontSize: '1.875rem',
            fontWeight: '700',
            color: '#1f2937',
            marginBottom: '0.5rem'
          }}>
            Batch Settlement
          </h1>
          <p style={{ color: '#6b7280' }}>
            Process multiple payments for settlement in bulk
          </p>
        </div>

        {/* Results Section */}
        {results && (
          <div style={{
            background: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: '8px',
            padding: '1.5rem',
            marginBottom: '2rem'
          }}>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
              <CheckCircle size={24} style={{ color: '#10b981', flexShrink: 0 }} />
              <div>
                <h3 style={{ fontWeight: '600', color: '#1f2937', marginBottom: '0.5rem' }}>
                  Batch Processing Complete
                </h3>
                <div style={{ color: '#6b7280', fontSize: '0.875rem' }}>
                  <p>✅ Successful: {results.successful} payments</p>
                  <p>❌ Failed: {results.failed} payments</p>
                  <p>📊 Total: {results.total} payments</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filter Section */}
        <div style={{
          display: 'flex',
          gap: '1rem',
          marginBottom: '2rem',
          alignItems: 'center',
          flexWrap: 'wrap'
        }}>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{
              padding: '0.5rem 1rem',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              fontSize: '0.875rem',
              fontFamily: 'inherit',
              cursor: 'pointer'
            }}
          >
            <option value="processing">Processing (Ready to Settle)</option>
            <option value="created">Created (Not Approved Yet)</option>
            <option value="approved">Approved (Not Processing)</option>
            <option value="settled">Settled</option>
            <option value="failed">Failed</option>
          </select>

          <div style={{
            display: 'flex',
            gap: '0.5rem',
            marginLeft: 'auto',
            flexWrap: 'wrap'
          }}>
            <button
              onClick={selectAll}
              style={{
                padding: '0.5rem 1rem',
                background: selectedPayments.size === payments.length ? '#667eea' : '#f3f4f6',
                color: selectedPayments.size === payments.length ? 'white' : '#374151',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '500',
                fontSize: '0.875rem'
              }}
            >
              {selectedPayments.size === payments.length ? 'Deselect All' : 'Select All'}
            </button>

            <button
              onClick={handleBatchSettlement}
              disabled={submitting || selectedPayments.size === 0}
              style={{
                padding: '0.5rem 1rem',
                background: submitting || selectedPayments.size === 0 ? '#d1d5db' : '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: submitting || selectedPayments.size === 0 ? 'not-allowed' : 'pointer',
                fontWeight: '500',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              {submitting ? (
                <>
                  <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} />
                  Processing...
                </>
              ) : (
                <>
                  <Plus size={16} />
                  Settle {selectedPayments.size} Payment{selectedPayments.size !== 1 ? 's' : ''}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Payments Table */}
        {payments.length === 0 ? (
          <div style={{
            background: '#f9fafb',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            padding: '3rem 2rem',
            textAlign: 'center'
          }}>
            <AlertCircle size={32} style={{
              margin: '0 auto 1rem',
              color: '#9ca3af'
            }} />
            <p style={{ color: '#6b7280', marginBottom: '0.5rem' }}>
              No payments found
            </p>
            <p style={{ color: '#9ca3af', fontSize: '0.875rem' }}>
              There are no payments in "{filterStatus}" status ready for settlement
            </p>
          </div>
        ) : (
          <div style={{
            overflowX: 'auto',
            borderRadius: '8px',
            border: '1px solid #e5e7eb'
          }}>
            <table style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.875rem'
            }}>
              <thead style={{
                background: '#f9fafb',
                borderBottom: '1px solid #e5e7eb'
              }}>
                <tr>
                  <th style={{
                    padding: '1rem',
                    textAlign: 'left',
                    fontWeight: '600',
                    color: '#374151',
                    width: '50px'
                  }}>
                    <input
                      type="checkbox"
                      checked={selectedPayments.size === payments.length}
                      onChange={selectAll}
                      style={{ cursor: 'pointer' }}
                    />
                  </th>
                  <th style={{
                    padding: '1rem',
                    textAlign: 'left',
                    fontWeight: '600',
                    color: '#374151'
                  }}>
                    Transaction ID
                  </th>
                  <th style={{
                    padding: '1rem',
                    textAlign: 'left',
                    fontWeight: '600',
                    color: '#374151'
                  }}>
                    Type
                  </th>
                  <th style={{
                    padding: '1rem',
                    textAlign: 'left',
                    fontWeight: '600',
                    color: '#374151'
                  }}>
                    Payee
                  </th>
                  <th style={{
                    padding: '1rem',
                    textAlign: 'right',
                    fontWeight: '600',
                    color: '#374151'
                  }}>
                    Amount
                  </th>
                  <th style={{
                    padding: '1rem',
                    textAlign: 'left',
                    fontWeight: '600',
                    color: '#374151'
                  }}>
                    Status
                  </th>
                  <th style={{
                    padding: '1rem',
                    textAlign: 'left',
                    fontWeight: '600',
                    color: '#374151'
                  }}>
                    Created
                  </th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment, idx) => (
                  <tr
                    key={payment.transaction_id}
                    style={{
                      borderBottom: '1px solid #e5e7eb',
                      background: selectedPayments.has(payment.transaction_id)
                        ? '#f0f9ff'
                        : idx % 2 === 0
                        ? '#ffffff'
                        : '#f9fafb'
                    }}
                  >
                    <td style={{ padding: '1rem' }}>
                      <input
                        type="checkbox"
                        checked={selectedPayments.has(payment.transaction_id)}
                        onChange={() => togglePaymentSelection(payment.transaction_id)}
                        style={{ cursor: 'pointer' }}
                      />
                    </td>
                    <td style={{
                      padding: '1rem',
                      fontFamily: 'monospace',
                      color: '#667eea',
                      fontWeight: '500'
                    }}>
                      {payment.transaction_id}
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span style={{
                        background: getPaymentTypeColor(payment.payment_type),
                        color: 'white',
                        padding: '0.25rem 0.75rem',
                        borderRadius: '12px',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        textTransform: 'uppercase',
                        display: 'inline-block'
                      }}>
                        {payment.payment_type}
                      </span>
                    </td>
                    <td style={{ padding: '1rem', color: '#1f2937' }}>
                      {payment.payee_name || 'N/A'}
                    </td>
                    <td style={{
                      padding: '1rem',
                      textAlign: 'right',
                      fontWeight: '600',
                      color: '#1f2937'
                    }}>
                      {formatCurrency(payment.amount, payment.currency)}
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span style={{
                        background: payment.status === 'processing'
                          ? '#fef3c7'
                          : payment.status === 'approved'
                          ? '#dbeafe'
                          : '#f3f4f6',
                        color: payment.status === 'processing'
                          ? '#92400e'
                          : payment.status === 'approved'
                          ? '#1e40af'
                          : '#374151',
                        padding: '0.25rem 0.75rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        textTransform: 'capitalize'
                      }}>
                        {payment.status}
                      </span>
                    </td>
                    <td style={{
                      padding: '1rem',
                      color: '#6b7280',
                      fontSize: '0.8rem'
                    }}>
                      {formatDate(payment.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Summary */}
        {payments.length > 0 && (
          <div style={{
            marginTop: '2rem',
            padding: '1rem',
            background: '#f3f4f6',
            borderRadius: '8px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div style={{ color: '#6b7280' }}>
              <p style={{ margin: 0, fontSize: '0.875rem' }}>
                <strong>{selectedPayments.size}</strong> of <strong>{payments.length}</strong> payments selected
              </p>
            </div>
            <div style={{
              display: 'flex',
              gap: '2rem',
              color: '#1f2937',
              fontWeight: '500'
            }}>
              <div>
                Total Selected: <span style={{ color: '#667eea' }}>
                  {formatCurrency(
                    Array.from(selectedPayments).reduce((sum, id) => {
                      const payment = payments.find(p => p.transaction_id === id)
                      return sum + (payment?.amount || 0)
                    }, 0)
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
  )
}
