import React, { useState, useEffect } from 'react'
import { Search, Filter, Download, FileText, Eye, Edit2, XCircle, Loader, X } from 'lucide-react'
import { useAuth, API_BASE_URL } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { exportToCSV, exportDataToPDF } from '../utils/exportUtils'

export default function PaymentsList() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [payments, setPayments] = useState([])
  const [allPayments, setAllPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedPayment, setSelectedPayment] = useState(null)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [paymentDetails, setPaymentDetails] = useState(null)
  const [statusHistory, setStatusHistory] = useState([])
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editFormData, setEditFormData] = useState({})
  const [editLoading, setEditLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [filteredPayments, setFilteredPayments] = useState([])
  const itemsPerPage = 6
  const { user } = useAuth()
  const { success, error: showError } = useToast()

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('token')
        const response = await fetch(`${API_BASE_URL}/api/v1/payments?limit=100`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const data = await response.json()
          // Transform API response to match UI format
          const transformedPayments = (data.items || []).map(p => ({
            id: p.transaction_id,
            recipient: p.payee_name,
            amount: parseFloat(p.amount || 0),
            amountFormatted: `$${p.amount?.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) || '0.00'}`,
            status: p.status?.replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') || 'Pending',
            type: p.payment_type?.toUpperCase() || 'ACH',
            date: new Date(p.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
            dateObj: new Date(p.created_at)
          }))
          setAllPayments(transformedPayments)
          setPayments(transformedPayments)
        } else {
          setAllPayments([])
          setPayments([])
        }
      } catch (err) {
        console.error('Error fetching payments:', err)
        setError('Failed to load payments')
        setAllPayments([])
        setPayments([])
      } finally {
        setLoading(false)
      }
    }

    fetchPayments()
  }, [])

  const handleView = async (payment) => {
    setSelectedPayment(payment)
    setShowDetailModal(true)
    setDetailLoading(true)

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/payments/${payment.id}/details`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const details = await response.json()
        setPaymentDetails(details)
        setStatusHistory(details.status_history || [])
      } else {
        setPaymentDetails(null)
        setStatusHistory([])
      }
    } catch (err) {
      console.error('Error fetching payment details:', err)
      setPaymentDetails(null)
      setStatusHistory([])
    } finally {
      setDetailLoading(false)
    }
  }

  const handleEdit = (payment) => {
    // Only allow editing pending or awaiting approval payments
    if (!['Pending', 'Awaiting Approval'].includes(payment.status)) {
      showError(`Cannot edit ${payment.status.toLowerCase()} payments`)
      return
    }
    setEditFormData({
      payee_name: payment.recipient,
      amount: payment.amount,
      purpose: ''
    })
    setSelectedPayment(payment)
    setShowEditModal(true)
  }

  const handleUpdatePayment = async () => {
    if (!editFormData.payee_name || !editFormData.amount) {
      showError('Please fill in all required fields')
      return
    }

    setEditLoading(true)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/payments/${selectedPayment.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          payee_name: editFormData.payee_name,
          amount: parseFloat(editFormData.amount),
          purpose: editFormData.purpose || undefined
        })
      })

      if (response.ok) {
        // Update the local state
        const updatedPayments = allPayments.map(p =>
          p.id === selectedPayment.id
            ? {
                ...p,
                recipient: editFormData.payee_name,
                amount: parseFloat(editFormData.amount),
                amountFormatted: `$${parseFloat(editFormData.amount).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`
              }
            : p
        )
        setAllPayments(updatedPayments)
        setPayments(updatedPayments)

        success('Payment updated successfully')
        setShowEditModal(false)
        setEditFormData({})
        setSelectedPayment(null)
      } else {
        const error = await response.json()
        showError(error.detail || 'Failed to update payment')
      }
    } catch (err) {
      console.error('Error updating payment:', err)
      showError('Error updating payment')
    } finally {
      setEditLoading(false)
    }
  }

  const handleDelete = async (paymentId) => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/payments/${paymentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        setAllPayments(prev => prev.filter(p => p.id !== paymentId))
        setPayments(prev => prev.filter(p => p.id !== paymentId))
        success('Payment deleted successfully')
      } else {
        showError('Failed to delete payment')
      }
    } catch (err) {
      console.error('Error deleting payment:', err)
      showError('Error deleting payment')
    } finally {
      setShowDeleteConfirm(null)
    }
  }

  // Apply filters
  useEffect(() => {
    let filtered = allPayments

    // Search filter
    if (search.trim()) {
      filtered = filtered.filter(p =>
        p.id.toLowerCase().includes(search.toLowerCase()) ||
        p.recipient.toLowerCase().includes(search.toLowerCase())
      )
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(p => p.status.toLowerCase() === statusFilter)
    }

    // Type filter
    if (typeFilter !== 'all') {
      filtered = filtered.filter(p => p.type.toLowerCase() === typeFilter.toLowerCase())
    }

    // Amount range filter
    if (minAmount !== '') {
      filtered = filtered.filter(p => p.amount >= parseFloat(minAmount))
    }
    if (maxAmount !== '') {
      filtered = filtered.filter(p => p.amount <= parseFloat(maxAmount))
    }

    // Date range filter
    if (startDate) {
      const start = new Date(startDate)
      filtered = filtered.filter(p => p.dateObj >= start)
    }
    if (endDate) {
      const end = new Date(endDate)
      end.setHours(23, 59, 59)
      filtered = filtered.filter(p => p.dateObj <= end)
    }

    // Save filtered results and reset to page 1 when filters change
    setFilteredPayments(filtered)
    setCurrentPage(1)
  }, [search, statusFilter, typeFilter, minAmount, maxAmount, startDate, endDate, allPayments])

  // Apply pagination when filteredPayments or currentPage changes
  useEffect(() => {
    if (filteredPayments.length === 0) {
      setPayments([])
      return
    }

    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    const paginatedPayments = filteredPayments.slice(startIndex, endIndex)
    setPayments(paginatedPayments)
  }, [filteredPayments, currentPage, itemsPerPage])

  const getStatusColor = (status) => {
    const colors = {
      'Created': { bg: '#dbeafe', text: '#0c4a6e' },
      'Validated': { bg: '#d1fae5', text: '#065f46' },
      'Compliance Check': { bg: '#fce7f3', text: '#831843' },
      'Fraud Analysis': { bg: '#fcd34d', text: '#78350f' },
      'Awaiting Approval': { bg: '#fed7aa', text: '#92400e' },
      'Approved': { bg: '#d1fae5', text: '#065f46' },
      'Processing': { bg: '#fef3c7', text: '#92400e' },
      'Settled': { bg: '#ecfdf5', text: '#065f46' },
      'Failed': { bg: '#fee2e2', text: '#991b1b' },
      'Cancelled': { bg: '#f3f4f6', text: '#6b7280' },
      'Pending': { bg: '#f3f4f6', text: '#374151' }
    }
    return colors[status] || { bg: '#f3f4f6', text: '#374151' }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Payments</h1>
        <p className="page-subtitle">Manage and track all your payments</p>
      </div>

      {/* Toolbar */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '10px', color: 'var(--text-secondary)' }} />
            <input
              type="text"
              placeholder="Search transactions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                paddingLeft: '36px',
                padding: '8px 12px 8px 36px',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                fontSize: '0.875rem'
              }}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              fontSize: '0.875rem',
              backgroundColor: 'white'
            }}
          >
            <option value="all">All Status</option>
            <option value="created">Created</option>
            <option value="validated">Validated</option>
            <option value="compliance_check">Compliance Check</option>
            <option value="fraud_analysis">Fraud Analysis</option>
            <option value="awaiting_approval">Awaiting Approval</option>
            <option value="approved">Approved</option>
            <option value="processing">Processing</option>
            <option value="settled">Settled</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="btn btn-secondary"
              style={{ flex: 1 }}
            >
              <Filter size={16} />
              {showAdvancedFilters ? 'Hide' : 'Show'} Filters
            </button>
          </div>
        </div>

        {/* Advanced Filters */}
        {showAdvancedFilters && (
          <div style={{
            backgroundColor: 'var(--bg-light)',
            padding: '1rem',
            borderRadius: '6px',
            borderTop: '1px solid var(--border)',
            marginTop: '1rem'
          }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', display: 'block' }}>Payment Type</label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.875rem',
                    backgroundColor: 'white'
                  }}
                >
                  <option value="all">All Types</option>
                  <option value="ach">ACH</option>
                  <option value="wire">Wire</option>
                  <option value="rtp">RTP</option>
                  <option value="intl">International</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', display: 'block' }}>Min Amount ($)</label>
                <input
                  type="number"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  placeholder="0"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.875rem'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', display: 'block' }}>Max Amount ($)</label>
                <input
                  type="number"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  placeholder="999999"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.875rem'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', display: 'block' }}>Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.875rem'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', display: 'block' }}>End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.875rem'
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button
                  onClick={() => {
                    setSearch('')
                    setStatusFilter('all')
                    setTypeFilter('all')
                    setMinAmount('')
                    setMaxAmount('')
                    setStartDate('')
                    setEndDate('')
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    backgroundColor: 'white',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: 600
                  }}
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>
        )}

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Showing {payments.length} of {allPayments.length} payments
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => {
                const columns = [
                  { label: 'Transaction ID', key: 'id' },
                  { label: 'Recipient', key: 'recipient' },
                  { label: 'Amount', key: 'amountFormatted' },
                  { label: 'Status', key: 'status' },
                  { label: 'Type', key: 'type' },
                  { label: 'Date', key: 'date' }
                ]
                exportToCSV(payments, 'payments-export', columns)
                success('Payments exported to CSV')
              }}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              <Download size={16} />
              Export CSV
            </button>
            <button
              onClick={() => {
                const columns = [
                  { label: 'Transaction ID', key: 'id' },
                  { label: 'Recipient', key: 'recipient' },
                  { label: 'Amount', key: 'amountFormatted' },
                  { label: 'Status', key: 'status' },
                  { label: 'Type', key: 'type' },
                  { label: 'Date', key: 'date' }
                ]
                exportDataToPDF(payments, 'payments-report', 'Payments Report', columns)
                success('Payments exported to PDF')
              }}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#6366f1',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              <FileText size={16} />
              Export PDF
            </button>
          </div>
        </div>
      </div>

      {/* Payments Table */}
      <div className="card">
        {loading && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
            <Loader size={32} style={{ animation: 'spin 1s linear infinite' }} />
          </div>
        )}
        {error && (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
            {error}
          </div>
        )}
        {!loading && !error && payments.length === 0 && (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            No payments found. Create your first payment to get started!
          </div>
        )}
        {!loading && payments.length > 0 && <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Transaction ID
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Recipient
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Amount
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Type
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Status
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Date
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => {
                const colors = getStatusColor(payment.status)
                return (
                  <tr key={payment.id} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-light)'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <td style={{ padding: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>{payment.id}</td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{payment.recipient}</td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>{payment.amountFormatted}</td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.25rem 0.75rem',
                        borderRadius: '6px',
                        backgroundColor: 'var(--bg-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 600
                      }}>
                        {payment.type}
                      </span>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.25rem 0.75rem',
                        borderRadius: '9999px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        backgroundColor: colors.bg,
                        color: colors.text
                      }}>
                        {payment.status}
                      </span>
                    </td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{payment.date}</td>
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="icon-btn"
                          title="View Payment Details"
                          onClick={() => handleView(payment)}
                          style={{ cursor: 'pointer', backgroundColor: 'transparent', border: 'none', padding: '4px' }}
                        >
                          <Eye size={16} style={{ color: 'var(--primary)' }} />
                        </button>
                        {['tenant_admin', 'finance_manager', 'cfo'].includes(user?.role?.toLowerCase()) && (
                          <>
                            <button
                              className="icon-btn"
                              title="Edit Payment"
                              onClick={() => handleEdit(payment)}
                              style={{ cursor: 'pointer', backgroundColor: 'transparent', border: 'none', padding: '4px' }}
                            >
                              <Edit2 size={16} style={{ color: 'var(--accent)' }} />
                            </button>
                            <button
                              className="icon-btn"
                              title="Cancel Payment"
                              onClick={() => setShowDeleteConfirm(payment.id)}
                              style={{ cursor: 'pointer', backgroundColor: 'transparent', border: 'none', padding: '4px' }}
                            >
                              <XCircle size={16} style={{ color: 'var(--danger)' }} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        }

        {/* Pagination */}
        {!loading && filteredPayments.length > 0 &&
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Showing {(currentPage - 1) * itemsPerPage + 1}-{Math.min(currentPage * itemsPerPage, filteredPayments.length)} of {filteredPayments.length} payments
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </button>
            {Array.from({ length: Math.ceil(filteredPayments.length / itemsPerPage) }, (_, i) => i + 1).map(page => (
              <button
                key={page}
                className={`btn ${page === currentPage ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </button>
            ))}
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setCurrentPage(Math.min(Math.ceil(filteredPayments.length / itemsPerPage), currentPage + 1))}
              disabled={currentPage === Math.ceil(filteredPayments.length / itemsPerPage)}
            >
              Next
            </button>
          </div>
        </div>
        }
      </div>

      {/* Payment Detail Modal */}
      {showDetailModal && selectedPayment && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '2rem',
            maxWidth: '700px',
            width: '90%',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>Payment Details</h2>
              <button
                onClick={() => {
                  setShowDetailModal(false)
                  setPaymentDetails(null)
                  setStatusHistory([])
                }}
                style={{ backgroundColor: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.5rem' }}
              >
                <X size={24} />
              </button>
            </div>

            {detailLoading ? (
              <div style={{ textAlign: 'center', padding: '2rem' }}>
                <Loader size={32} style={{ animation: 'spin 1s linear infinite' }} />
              </div>
            ) : (
              <>
                {/* Payment Information */}
                <div style={{ display: 'grid', gap: '1rem', marginBottom: '2rem' }}>
                  <div>
                    <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Transaction ID</label>
                    <p style={{ margin: '0.5rem 0 0', fontSize: '0.9375rem', fontWeight: 500 }}>{selectedPayment.id}</p>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Recipient</label>
                    <p style={{ margin: '0.5rem 0 0', fontSize: '0.9375rem', fontWeight: 500 }}>{selectedPayment.recipient}</p>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Amount</label>
                    <p style={{ margin: '0.5rem 0 0', fontSize: '0.9375rem', fontWeight: 600, color: 'var(--success)' }}>{selectedPayment.amountFormatted}</p>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Type</label>
                      <p style={{ margin: '0.5rem 0 0', fontSize: '0.9375rem', fontWeight: 500 }}>{selectedPayment.type}</p>
                    </div>
                    <div>
                      <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Current Status</label>
                      <p style={{ margin: '0.5rem 0 0', fontSize: '0.9375rem', fontWeight: 500 }}>{selectedPayment.status}</p>
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Created Date</label>
                    <p style={{ margin: '0.5rem 0 0', fontSize: '0.9375rem', fontWeight: 500 }}>{selectedPayment.date}</p>
                  </div>
                </div>

                {/* Status History Timeline */}
                {statusHistory && statusHistory.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: '2rem', marginBottom: '2rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1.5rem' }}>Status History</h3>
                    <div style={{ position: 'relative' }}>
                      {statusHistory.map((entry, index) => (
                        <div key={entry.history_id} style={{ display: 'flex', marginBottom: index !== statusHistory.length - 1 ? '2rem' : '0' }}>
                          {/* Timeline dot and line */}
                          <div style={{ position: 'relative', width: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <div style={{
                              width: '12px',
                              height: '12px',
                              borderRadius: '50%',
                              backgroundColor: '#10b981',
                              border: '3px solid white',
                              boxShadow: '0 0 0 2px #10b981',
                              position: 'relative',
                              zIndex: 2
                            }}></div>
                            {index !== statusHistory.length - 1 && (
                              <div style={{
                                position: 'absolute',
                                top: '12px',
                                width: '2px',
                                height: 'calc(100% + 1rem)',
                                backgroundColor: '#e5e7eb'
                              }}></div>
                            )}
                          </div>
                          {/* Content */}
                          <div style={{ marginLeft: '1.5rem', flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                              <div>
                                <p style={{ fontSize: '0.9375rem', fontWeight: 600, margin: '0 0 0.25rem' }}>
                                  {entry.new_status.replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')}
                                </p>
                                {entry.reason && (
                                  <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', margin: 0 }}>{entry.reason}</p>
                                )}
                                {entry.notes && (
                                  <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0' }}>{entry.notes}</p>
                                )}
                              </div>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', marginLeft: '1rem' }}>
                                {new Date(entry.created_at).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
              <button
                onClick={() => {
                  setShowDetailModal(false)
                  setPaymentDetails(null)
                  setStatusHistory([])
                }}
                style={{
                  flex: 1,
                  padding: '0.75rem 1rem',
                  backgroundColor: 'var(--bg-light)',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9375rem'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '2rem',
            maxWidth: '400px',
            width: '90%',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)'
          }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 0.5rem' }}>Cancel Payment?</h2>
            <p style={{ color: 'var(--text-secondary)', margin: '0 0 2rem' }}>
              Are you sure you want to cancel this payment? This action cannot be undone.
            </p>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                style={{
                  flex: 1,
                  padding: '0.75rem 1rem',
                  backgroundColor: 'var(--bg-light)',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9375rem'
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(showDeleteConfirm)}
                style={{
                  flex: 1,
                  padding: '0.75rem 1rem',
                  backgroundColor: 'var(--danger)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9375rem'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Payment Modal */}
      {showEditModal && selectedPayment && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '2rem',
            maxWidth: '500px',
            width: '90%',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>Edit Payment</h2>
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditFormData({})
                  setSelectedPayment(null)
                }}
                style={{ backgroundColor: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.5rem' }}
              >
                <X size={24} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: '1.25rem' }}>
              {/* Transaction ID - Read Only */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Transaction ID
                </label>
                <input
                  type="text"
                  value={selectedPayment.id}
                  disabled
                  style={{
                    marginTop: '0.5rem',
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    backgroundColor: 'var(--bg-light)',
                    color: 'var(--text-secondary)',
                    cursor: 'not-allowed'
                  }}
                />
              </div>

              {/* Recipient Name - Editable */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Recipient Name *
                </label>
                <input
                  type="text"
                  value={editFormData.payee_name || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, payee_name: e.target.value })}
                  placeholder="Enter recipient name"
                  style={{
                    marginTop: '0.5rem',
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Amount - Editable */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Amount (USD) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editFormData.amount || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, amount: e.target.value })}
                  placeholder="Enter amount"
                  style={{
                    marginTop: '0.5rem',
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Purpose - Editable */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Purpose / Description
                </label>
                <textarea
                  value={editFormData.purpose || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, purpose: e.target.value })}
                  placeholder="Enter payment purpose"
                  rows="3"
                  style={{
                    marginTop: '0.5rem',
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                  }}
                />
              </div>

              {/* Payment Type - Read Only */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Payment Type
                  </label>
                  <input
                    type="text"
                    value={selectedPayment.type || 'ACH'}
                    disabled
                    style={{
                      marginTop: '0.5rem',
                      width: '100%',
                      padding: '0.75rem 1rem',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      fontSize: '0.9375rem',
                      backgroundColor: 'var(--bg-light)',
                      color: 'var(--text-secondary)',
                      cursor: 'not-allowed'
                    }}
                  />
                </div>

                {/* Status - Read Only */}
                <div>
                  <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Status
                  </label>
                  <input
                    type="text"
                    value={selectedPayment.status || 'Pending'}
                    disabled
                    style={{
                      marginTop: '0.5rem',
                      width: '100%',
                      padding: '0.75rem 1rem',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      fontSize: '0.9375rem',
                      backgroundColor: 'var(--bg-light)',
                      color: 'var(--text-secondary)',
                      cursor: 'not-allowed'
                    }}
                  />
                </div>
              </div>

              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontStyle: 'italic', marginTop: '0.5rem' }}>
                Note: Only pending and awaiting approval payments can be edited. Other fields are read-only.
              </div>
            </div>

            <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditFormData({})
                  setSelectedPayment(null)
                }}
                style={{
                  flex: 1,
                  padding: '0.75rem 1rem',
                  backgroundColor: 'var(--bg-light)',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9375rem'
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleUpdatePayment}
                disabled={editLoading}
                style={{
                  flex: 1,
                  padding: '0.75rem 1rem',
                  backgroundColor: editLoading ? 'var(--text-secondary)' : 'var(--primary)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: editLoading ? 'not-allowed' : 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9375rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem'
                }}
              >
                {editLoading && <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} />}
                {editLoading ? 'Updating...' : 'Update Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
