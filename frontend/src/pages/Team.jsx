import React, { useState, useEffect } from 'react'
import { Users, Plus, Mail, Shield, Trash2, Loader, Copy, CheckCircle, Clock } from 'lucide-react'
import { useAuth, API_BASE_URL } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const roles = [
  { value: 'TENANT_ADMIN', label: 'Admin', description: 'Full access to all features' },
  { value: 'FINANCE_MANAGER', label: 'Finance Manager', description: 'Can create and manage payments' },
  { value: 'APPROVER', label: 'Approver', description: 'Can approve payments' },
  { value: 'ACCOUNTANT', label: 'Accountant', description: 'Can view reports and analytics' },
  { value: 'VIEWER', label: 'Viewer', description: 'Read-only access' },
]

export default function Team() {
  const [members, setMembers] = useState([])
  const [allMembers, setAllMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showInviteForm, setShowInviteForm] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('FINANCE_MANAGER')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [pendingInvitations, setPendingInvitations] = useState(0)
  const [editingMemberId, setEditingMemberId] = useState(null)
  const [editingMemberRole, setEditingMemberRole] = useState(null)
  const [updatingId, setUpdatingId] = useState(null)
  const { user } = useAuth()
  const { success, error: showError } = useToast()

  useEffect(() => {
    const fetchMembers = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('token')
        const response = await fetch(`${API_BASE_URL}/api/v1/team?limit=100`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const data = await response.json()
          console.log('Team members fetched:', data.items)
          console.log('Pending invitations:', data.pending_invitations)
          // Log invitation links
          data.items?.forEach(item => {
            if (item.type === 'invitation') {
              console.log(`Invitation for ${item.email}:`, item.invitation_link)
            }
          })
          setAllMembers(data.items || [])
          setMembers(data.items || [])
          setPendingInvitations(data.pending_invitations || 0)
        } else {
          setAllMembers([])
          setMembers([])
          setPendingInvitations(0)
        }
      } catch (err) {
        console.error('Error fetching team members:', err)
        setError('Failed to load team members')
        setAllMembers([])
        setMembers([])
        setPendingInvitations(0)
      } finally {
        setLoading(false)
      }
    }

    fetchMembers()
  }, [])

  // Apply filters
  useEffect(() => {
    let filtered = allMembers

    // Search filter
    if (search.trim()) {
      filtered = filtered.filter(m =>
        (m.name && m.name.toLowerCase().includes(search.toLowerCase())) ||
        (m.email && m.email.toLowerCase().includes(search.toLowerCase()))
      )
    }

    // Role filter
    if (roleFilter !== 'all') {
      filtered = filtered.filter(m => m.role === roleFilter)
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(m => m.status === statusFilter)
    }

    setMembers(filtered)
  }, [search, roleFilter, statusFilter, allMembers])

  const handleInvite = async (e) => {
    e.preventDefault()
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/team/invite`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: inviteEmail,
          role: inviteRole.toLowerCase()
        })
      })

      if (response.ok) {
        const invitationData = await response.json()
        const listResponse = await fetch(`${API_BASE_URL}/api/v1/team?limit=100`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        if (listResponse.ok) {
          const data = await listResponse.json()
          setAllMembers(data.items || [])
          setMembers(data.items || [])
          setPendingInvitations(data.pending_invitations || 0)
        }
        setShowInviteForm(false)
        setInviteEmail('')
        setInviteRole('FINANCE_MANAGER')
        success(`Invitation sent to ${inviteEmail}. Share the invitation link with them to accept.`)
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to send invitation')
      }
    } catch (err) {
      console.error('Error inviting team member:', err)
      showError('Error inviting team member. Please try again.')
    }
  }

  const handleRemove = async (id) => {
    if (confirm('Are you sure you want to remove this member?')) {
      try {
        const token = localStorage.getItem('token')
        const response = await fetch(`${API_BASE_URL}/api/v1/team/${id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const deleteData = await response.json()
          console.log('Delete response:', deleteData)

          const listResponse = await fetch(`${API_BASE_URL}/api/v1/team?limit=100`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          })
          if (listResponse.ok) {
            const data = await listResponse.json()
            console.log('Updated team list:', data)
            setAllMembers(data.items || [])
            setMembers(data.items || [])
            setPendingInvitations(data.pending_invitations || 0)
            success('Team member removed successfully')
          } else {
            console.error('Failed to refresh team list:', listResponse.status)
            showError('Member removed but failed to refresh list')
          }
        } else {
          const errorData = await response.json()
          console.error('Delete failed:', response.status, errorData)
          showError(errorData.detail || 'Failed to remove team member')
        }
      } catch (err) {
        console.error('Error removing team member:', err)
        showError('Error removing team member. Please try again.')
      }
    }
  }

  const handleChangeRole = async (id, newRole) => {
    if (newRole === editingMemberRole) {
      setEditingMemberId(null)
      return
    }

    setUpdatingId(id)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/team/${id}/role`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ role: newRole.toLowerCase() })
      })

      if (response.ok) {
        const listResponse = await fetch(`${API_BASE_URL}/api/v1/team?limit=100`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        if (listResponse.ok) {
          const data = await listResponse.json()
          setAllMembers(data.items || [])
          setMembers(data.items || [])
          setEditingMemberId(null)
          setEditingMemberRole(null)
          success(`Role updated to ${roles.find(r => r.value === newRole)?.label}`)
        }
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to update role')
      }
    } catch (err) {
      console.error('Error updating role:', err)
      showError('Error updating role. Please try again.')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleCopyInviteLink = (member) => {
    // Use the invitation link from the member data
    const inviteLink = member.invitation_link

    if (!inviteLink) {
      showError('Invitation link not available')
      return
    }

    // Copy to clipboard - use modern API if available, fallback to older method
    const copyToClipboard = () => {
      if (navigator.clipboard && window.isSecureContext) {
        // Modern method (requires HTTPS)
        navigator.clipboard.writeText(inviteLink).then(() => {
          setCopiedId(member.id)
          success('Invitation link copied to clipboard!')
          setTimeout(() => setCopiedId(null), 2000)
        }).catch(() => {
          showError('Failed to copy link')
        })
      } else {
        // Fallback method for HTTP or older browsers
        try {
          const textArea = document.createElement('textarea')
          textArea.value = inviteLink
          textArea.style.position = 'fixed'
          textArea.style.left = '-999999px'
          document.body.appendChild(textArea)
          textArea.focus()
          textArea.select()
          document.execCommand('copy')
          document.body.removeChild(textArea)

          setCopiedId(member.id)
          success('Invitation link copied to clipboard!')
          setTimeout(() => setCopiedId(null), 2000)
        } catch (err) {
          console.error('Copy failed:', err)
          showError('Failed to copy link. Please copy manually: ' + inviteLink)
        }
      }
    }

    copyToClipboard()
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <Loader size={32} style={{ animation: 'spin 1s linear infinite' }} />
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Team Members</h1>
        <p className="page-subtitle">Manage your team and permissions</p>
      </div>

      {/* Filter Bar */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              placeholder="Search members..."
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
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              fontSize: '0.875rem',
              backgroundColor: 'white'
            }}
          >
            <option value="all">All Roles</option>
            <option value="TENANT_ADMIN">Admin</option>
            <option value="FINANCE_MANAGER">Finance Manager</option>
            <option value="APPROVER">Approver</option>
            <option value="ACCOUNTANT">Accountant</option>
            <option value="VIEWER">Viewer</option>
          </select>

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
            <option value="Active">Active</option>
            <option value="Pending">Pending</option>
          </select>

          <button
            onClick={() => {
              setSearch('')
              setRoleFilter('all')
              setStatusFilter('all')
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
        <div style={{ marginTop: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          Showing {members.length} of {allMembers.length} members
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid" style={{ marginBottom: '2rem' }}>
        <div className="stat-card">
          <div className="stat-card-label">Active Members</div>
          <div className="stat-card-value">{members.filter(m => m.type === 'user').length}</div>
          <div className="stat-card-change">Joined team members</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Pending Invites</div>
          <div className="stat-card-value">{pendingInvitations}</div>
          <div className="stat-card-change">Awaiting acceptance</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Admins</div>
          <div className="stat-card-value">{members.filter(m => m.type === 'user' && m.role === 'TENANT_ADMIN').length}</div>
          <div className="stat-card-change">Administrator accounts</div>
        </div>
      </div>

      {/* Invite Form */}
      {showInviteForm ? (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <div className="card-header">
            <h2 className="card-title">Invite Team Member</h2>
          </div>

          <form onSubmit={handleInvite} style={{ padding: '1.5rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="team@company.com"
                  required
                />
              </div>

              <div className="form-group">
                <label>Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  {roles.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button type="submit" className="btn btn-primary">
                Send Invite
              </button>
              <button
                type="button"
                onClick={() => setShowInviteForm(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div style={{ marginBottom: '2rem' }}>
          <button
            onClick={() => setShowInviteForm(true)}
            className="btn btn-primary"
          >
            <Plus size={18} />
            Invite Member
          </button>
        </div>
      )}

      {/* Members Table */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Team Members & Invitations</h2>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Name / Email
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Role
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Status
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Details
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '1rem', fontSize: '0.875rem' }}>
                    <div>
                      <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>
                        {member.type === 'invitation' ? (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Mail size={14} style={{ color: '#9ca3af' }} />
                            {member.email}
                          </span>
                        ) : (
                          member.name
                        )}
                      </div>
                      {member.type === 'user' && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {member.email}
                        </div>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem' }}>
                    {editingMemberId === member.id && member.type === 'user' ? (
                      <select
                        value={editingMemberRole || member.role}
                        onChange={(e) => {
                          setEditingMemberRole(e.target.value)
                          handleChangeRole(member.id, e.target.value)
                        }}
                        disabled={updatingId === member.id}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--primary)',
                          borderRadius: '6px',
                          fontSize: '0.875rem',
                          backgroundColor: 'white',
                          cursor: updatingId === member.id ? 'not-allowed' : 'pointer',
                          opacity: updatingId === member.id ? 0.6 : 1
                        }}
                      >
                        {roles.map(role => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        onClick={() => {
                          if (user?.role?.toLowerCase() === 'tenant_admin' && member.type === 'user') {
                            setEditingMemberId(member.id)
                            setEditingMemberRole(member.role)
                          }
                        }}
                        style={{
                          display: 'inline-block',
                          padding: '0.25rem 0.75rem',
                          borderRadius: '6px',
                          backgroundColor: 'var(--bg-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: user?.role?.toLowerCase() === 'tenant_admin' && member.type === 'user' ? 'pointer' : 'default',
                          transition: 'background 0.2s'
                        }}
                        onMouseEnter={(e) => {
                          if (user?.role?.toLowerCase() === 'tenant_admin' && member.type === 'user') {
                            e.currentTarget.style.backgroundColor = '#e5e7eb'
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'var(--bg-light)'
                        }}
                      >
                        {member.role.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')}
                        {user?.role?.toLowerCase() === 'tenant_admin' && member.type === 'user' && (
                          <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem' }}>✏️</span>
                        )}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.25rem 0.75rem',
                      borderRadius: '9999px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      backgroundColor:
                        member.type === 'invitation' ? '#fef3c7' :
                        member.status === 'Active' ? '#ecfdf5' : '#fef3c7',
                      color:
                        member.type === 'invitation' ? '#92400e' :
                        member.status === 'Active' ? '#065f46' : '#92400e'
                    }}>
                      {member.type === 'invitation' && <Clock size={12} />}
                      {member.type === 'user' && member.status === 'Active' && <CheckCircle size={12} />}
                      {member.type === 'invitation' ? 'Pending' : member.status}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    {member.type === 'user' && member.joined && member.joined}
                    {member.type === 'invitation' && member.expires_at && (
                      <span style={{ fontSize: '0.75rem' }}>Expires: {member.expires_at}</span>
                    )}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      {member.type === 'invitation' && user?.role?.toLowerCase() === 'tenant_admin' && (
                        <button
                          onClick={() => handleCopyInviteLink(member)}
                          className="icon-btn"
                          title={copiedId === member.id ? "Copied!" : "Copy invitation link"}
                          style={{
                            color: copiedId === member.id ? '#10b981' : 'var(--primary)',
                            transition: 'color 0.2s'
                          }}
                        >
                          {copiedId === member.id ? <CheckCircle size={16} /> : <Copy size={16} />}
                        </button>
                      )}
                      {user?.role?.toLowerCase() === 'tenant_admin' && (
                        <button
                          onClick={() => handleRemove(member.id)}
                          className="icon-btn"
                          title={member.type === 'invitation' ? "Revoke invitation" : "Remove member"}
                        >
                          <Trash2 size={16} style={{ color: 'var(--danger)' }} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
