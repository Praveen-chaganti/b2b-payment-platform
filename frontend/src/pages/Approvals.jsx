import React, { useState, useEffect } from 'react'
import { CheckCircle, XCircle, Clock, AlertCircle, Loader, Filter, Check, X, Download, FileText } from 'lucide-react'
import { useAuth, API_BASE_URL } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { exportToCSV, exportDataToPDF } from '../utils/exportUtils'

export default function Approvals() {
  const [selectedApproval, setSelectedApproval] = useState(null)
  const [pendingApprovals, setPendingApprovals] = useState([])
  const [approvedApprovals, setApprovedApprovals] = useState([])
  const [filteredApprovals, setFilteredApprovals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [riskFilter, setRiskFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [bulkLoading, setBulkLoading] = useState(false)
  const [metrics, setMetrics] = useState({ total_value: 0, pending_count: 0, approved_count: 0 })
  const { user } = useAuth()
  const { success, error: showError } = useToast()

  useEffect(() => {
    const fetchApprovals = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('token')

        console.log('🔍 Approvals Page: Starting fetch')
        console.log('   Token:', token ? 'Present' : 'MISSING ⚠️')
        console.log('   API URL:', API_BASE_URL)

        // Fetch PENDING approvals for the user to approve
        console.log('   Fetching pending approvals...')
        const response = await fetch(`${API_BASE_URL}/api/v1/approvals?limit=100`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        console.log('   Pending response status:', response.status)

        let pending = []
        if (response.ok) {
          const data = await response.json()
          pending = data.items || []
          console.log('   Pending approvals count:', pending.length)
          // Capture metrics from backend response
          if (data.metrics) {
            setMetrics(data.metrics)
          }
        }

        setPendingApprovals(pending)
        setFilteredApprovals(pending)

        // Fetch APPROVED approvals for the Recently Approved section
        try {
          console.log('   Fetching approved approvals (by current user)...')
          const approvedResponse = await fetch(`${API_BASE_URL}/api/v1/approvals?approval_status=approved&limit=100`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          })
          console.log('   Approved response status:', approvedResponse.status)
          if (approvedResponse.ok) {
            const approvedData = await approvedResponse.json()
            const approved = approvedData.items || []
            console.log('   Recently approved count:', approved.length)
            setApprovedApprovals(approved)
          } else {
            console.error('   Approved response not ok:', approvedResponse.status)
          }
        } catch (err) {
          console.error('❌ Error fetching approved approvals:', err)
        }
      } catch (err) {
        console.error('❌ Error fetching approvals:', err)
        console.error('   Error message:', err.message)
        console.error('   Stack:', err.stack)
        setError(`Failed to load approvals: ${err.message}`)
        setPendingApprovals([])
        setFilteredApprovals([])
      } finally {
        console.log('✓ Approvals fetch complete, loading set to false')
        setLoading(false)
      }
    }

    fetchApprovals()
  }, [])

  // Apply filters to PENDING approvals only
  useEffect(() => {
    let filtered = pendingApprovals

    // Search filter
    if (search.trim()) {
      filtered = filtered.filter(a =>
        (a.id && a.id.toLowerCase().includes(search.toLowerCase())) ||
        (a.recipient && a.recipient.toLowerCase().includes(search.toLowerCase())) ||
        (a.purpose && a.purpose.toLowerCase().includes(search.toLowerCase()))
      )
    }

    // Risk level filter
    if (riskFilter !== 'all') {
      filtered = filtered.filter(a => a.riskLevel === riskFilter)
    }

    // Status filter (only for pending approvals)
    if (statusFilter !== 'all') {
      filtered = filtered.filter(a => a.status === statusFilter)
    }

    setFilteredApprovals(filtered)
  }, [search, riskFilter, statusFilter, pendingApprovals])

  const getRiskBadgeColor = (level) => {
    const colors = {
      'low': { bg: '#ecfdf5', text: '#065f46' },
      'medium': { bg: '#fef3c7', text: '#92400e' },
      'high': { bg: '#fee2e2', text: '#991b1b' }
    }
    return colors[level] || { bg: '#f3f4f6', text: '#374151' }
  }

  const toggleSelection = (id) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredApprovals.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredApprovals.map(a => a.id)))
    }
  }

  // Helper function to refresh all approval data
  const refreshAllApprovals = async (token) => {
    try {
      // Refresh PENDING approvals
      const pendingResponse = await fetch(`${API_BASE_URL}/api/v1/approvals?limit=100`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      if (pendingResponse.ok) {
        const data = await pendingResponse.json()
        setPendingApprovals(data.items || [])
        setFilteredApprovals(data.items || [])
        if (data.metrics) {
          setMetrics(data.metrics)
        }
      }

      // Refresh APPROVED approvals
      const approvedResponse = await fetch(`${API_BASE_URL}/api/v1/approvals?approval_status=approved&limit=100`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      if (approvedResponse.ok) {
        const data = await approvedResponse.json()
        setApprovedApprovals(data.items || [])
      }
    } catch (err) {
      console.error('Error refreshing approvals:', err)
    }
  }

  const handleBulkApprove = async () => {
    if (selectedIds.size === 0) return
    if (!confirm(`Approve ${selectedIds.size} payment(s)?`)) return

    setBulkLoading(true)
    try {
      const token = localStorage.getItem('token')
      let successCount = 0

      for (const id of selectedIds) {
        try {
          const response = await fetch(`${API_BASE_URL}/api/v1/approvals/${id}/approve`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              decision: 'approved',
              notes: 'Approved via bulk action'
            })
          })
          if (response.ok) successCount++
        } catch (err) {
          console.error(`Error approving ${id}:`, err)
        }
      }

      // Refresh all approval data
      await refreshAllApprovals(token)

      setSelectedIds(new Set())
      success(`Successfully approved ${successCount} payment(s)`)
    } catch (err) {
      console.error('Error in bulk approve:', err)
      showError('Error approving payments. Please try again.')
    } finally {
      setBulkLoading(false)
    }
  }

  const handleBulkReject = async () => {
    if (selectedIds.size === 0) return
    if (!confirm(`Reject ${selectedIds.size} payment(s)?`)) return

    setBulkLoading(true)
    try {
      const token = localStorage.getItem('token')
      let successCount = 0

      for (const id of selectedIds) {
        try {
          const response = await fetch(`${API_BASE_URL}/api/v1/approvals/${id}/reject`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              decision: 'rejected',
              notes: 'Rejected via bulk action'
            })
          })
          if (response.ok) successCount++
        } catch (err) {
          console.error(`Error rejecting ${id}:`, err)
        }
      }

      // Refresh all approval data
      await refreshAllApprovals(token)

      setSelectedIds(new Set())
      success(`Successfully rejected ${successCount} payment(s)`)
    } catch (err) {
      console.error('Error in bulk reject:', err)
      showError('Error rejecting payments. Please try again.')
    } finally {
      setBulkLoading(false)
    }
  }

  const handleIndividualApprove = async (approvalId) => {
    if (!confirm('Approve this payment?')) return

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/approvals/${approvalId}/approve`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          decision: 'approved',
          notes: 'Approved'
        })
      })

      if (response.ok) {
        success('Payment approved successfully')
        // Refresh all approval data
        await refreshAllApprovals(token)
      } else {
        showError('Failed to approve payment')
      }
    } catch (err) {
      console.error('Error approving payment:', err)
      showError('Error approving payment')
    }
  }

  const handleIndividualReject = async (approvalId) => {
    if (!confirm('Reject this payment?')) return

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/approvals/${approvalId}/reject`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          decision: 'rejected',
          notes: 'Rejected'
        })
      })

      if (response.ok) {
        success('Payment rejected successfully')
        // Refresh all approval data
        await refreshAllApprovals(token)
      } else {
        showError('Failed to reject payment')
      }
    } catch (err) {
      console.error('Error rejecting payment:', err)
      showError('Error rejecting payment')
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Approvals</h1>
        <p className="page-subtitle">Review and approve pending payments</p>
      </div>

      {/* Filter Bar */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              placeholder="Search approvals..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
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
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              fontSize: '0.875rem',
              backgroundColor: 'white'
            }}
          >
            <option value="all">All Risk Levels</option>
            <option value="low">Low Risk</option>
            <option value="medium">Medium Risk</option>
            <option value="high">High Risk</option>
          </select>

          <button
            onClick={() => {
              setSearch('')
              setStatusFilter('all')
              setRiskFilter('all')
            }}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              backgroundColor: 'white',
              cursor: 'pointer',
              fontSize: '0.875rem',
              fontWeight: '600'
            }}
          >
            Clear Filters
          </button>
        </div>
        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Showing {filteredApprovals.length} of {pendingApprovals.length} pending approvals
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => {
                const columns = [
                  { label: 'Payment ID', key: 'id' },
                  { label: 'Amount', key: 'amount' },
                  { label: 'Status', key: 'status' },
                  { label: 'Risk Level', key: 'risk' },
                  { label: 'Requested Date', key: 'date' }
                ]
                exportToCSV(approvals, 'approvals-export', columns)
                success('Approvals exported to CSV')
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
                  { label: 'Payment ID', key: 'id' },
                  { label: 'Amount', key: 'amount' },
                  { label: 'Status', key: 'status' },
                  { label: 'Risk Level', key: 'risk' },
                  { label: 'Requested Date', key: 'date' }
                ]
                exportDataToPDF(approvals, 'approvals-report', 'Approvals Report', columns)
                success('Approvals exported to PDF')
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

      {/* Stats */}
      <div className="stats-grid" style={{ marginBottom: '2rem' }}>
        <div className="stat-card">
          <div className="stat-card-label">Pending Review</div>
          <div className="stat-card-value">{metrics.pending_count || 0}</div>
          <div className="stat-card-change">Awaiting your action</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Total Value</div>
          <div className="stat-card-value">
            ${(() => {
              const total = metrics.total_value || 0
              if (total >= 1000) {
                return (total / 1000).toLocaleString('en-US', {maximumFractionDigits: 1}) + 'K'
              }
              return total.toLocaleString('en-US', {maximumFractionDigits: 2})
            })()}
          </div>
          <div className="stat-card-change">Under review</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Approved</div>
          <div className="stat-card-value">{metrics.approved_count || 0}</div>
          <div className="stat-card-change positive">✓ Processed</div>
        </div>
      </div>

      {/* Bulk Action Toolbar */}
      {selectedIds.size > 0 && (
        <div style={{
          backgroundColor: '#dbeafe',
          border: '1px solid #93c5fd',
          borderRadius: '8px',
          padding: '1rem',
          marginBottom: '2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#1e40af' }}>
            {selectedIds.size} approval(s) selected
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              onClick={handleBulkApprove}
              disabled={bulkLoading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1rem',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600,
                opacity: bulkLoading ? 0.6 : 1
              }}
            >
              <Check size={16} />
              {bulkLoading ? 'Processing...' : 'Approve All'}
            </button>
            <button
              onClick={handleBulkReject}
              disabled={bulkLoading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1rem',
                backgroundColor: '#ef4444',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600,
                opacity: bulkLoading ? 0.6 : 1
              }}
            >
              <X size={16} />
              {bulkLoading ? 'Processing...' : 'Reject All'}
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              disabled={bulkLoading}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: 'white',
                color: '#374151',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
          <Loader size={32} style={{ animation: 'spin 1s linear infinite' }} />
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div style={{
          padding: '2rem',
          backgroundColor: '#fee2e2',
          border: '1px solid #fca5a5',
          borderRadius: '8px',
          color: '#991b1b',
          marginBottom: '2rem'
        }}>
          <h3>Error Loading Approvals</h3>
          <p>{error}</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '1rem',
              padding: '0.5rem 1rem',
              backgroundColor: '#dc2626',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Pending Approvals */}
      {!loading && (
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <input
              type="checkbox"
              checked={filteredApprovals.length > 0 && selectedIds.size === filteredApprovals.length}
              onChange={toggleSelectAll}
              style={{ width: '18px', height: '18px', cursor: 'pointer' }}
            />
            <div>
              <h2 className="card-title">Pending Approvals</h2>
              <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{filteredApprovals.length} items</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
          {filteredApprovals.map((approval) => {
            const riskColors = getRiskBadgeColor(approval.riskLevel)
            return (
              <div
                key={approval.id}
                className="card"
                style={{
                  cursor: 'pointer',
                  border: selectedIds.has(approval.id) ? '2px solid #06b6d4' : selectedApproval?.id === approval.id ? '2px solid var(--primary)' : '1px solid var(--border)',
                  backgroundColor: selectedIds.has(approval.id) ? '#ecfdf5' : selectedApproval?.id === approval.id ? 'var(--bg-lighter)' : 'white',
                  position: 'relative'
                }}
                onClick={() => setSelectedApproval(approval)}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.has(approval.id)}
                  onChange={(e) => {
                    e.stopPropagation()
                    toggleSelection(approval.id)
                  }}
                  style={{
                    position: 'absolute',
                    top: '1rem',
                    right: '1rem',
                    width: '18px',
                    height: '18px',
                    cursor: 'pointer'
                  }}
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem', paddingRight: '2rem' }}>
                  <div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>{approval.id}</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>{approval.amount}</div>
                  </div>
                  <span style={{
                    display: 'inline-block',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '9999px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    backgroundColor: riskColors.bg,
                    color: riskColors.text,
                    textTransform: 'capitalize'
                  }}>
                    {approval.riskLevel} risk
                  </span>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                    <strong>Recipient:</strong> {approval.recipient}
                  </div>
                  <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                    <strong>Purpose:</strong> {approval.purpose}
                  </div>
                  <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                    <strong>Requester:</strong> {approval.requester} ({approval.department})
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Submitted: {approval.submittedAt}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    onClick={() => handleIndividualApprove(approval.id)}
                    className="btn btn-success"
                    style={{ flex: 1 }}
                  >
                    <CheckCircle size={16} />
                    Approve
                  </button>
                  <button
                    onClick={() => handleIndividualReject(approval.id)}
                    className="btn btn-danger"
                    style={{ flex: 1 }}
                  >
                    <XCircle size={16} />
                    Reject
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      )}

      {/* Recently Approved */}
      {!loading && (
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Recently Approved</h2>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Approval ID
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Amount
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Recipient
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Status
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Approved By
                </th>
              </tr>
            </thead>
            <tbody>
              {approvedApprovals.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No recently approved payments
                  </td>
                </tr>
              ) : approvedApprovals.map((approval) => (
                <tr key={approval.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>{approval.id}</td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>{approval.amount}</td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{approval.recipient}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      display: 'inline-block',
                      padding: '0.25rem 0.75rem',
                      borderRadius: '9999px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      backgroundColor: '#ecfdf5',
                      color: '#065f46'
                    }}>
                      ✓ Approved
                    </span>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{approval.approvedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  )
}
