import React, { useState, useEffect } from 'react'
import { Building2, Plus, Search, Edit2, XCircle, CheckCircle, AlertCircle, Loader, Check, X } from 'lucide-react'
import { useAuth, API_BASE_URL } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function Vendors() {
  const [vendors, setVendors] = useState([])
  const [allVendors, setAllVendors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [kycFilter, setKycFilter] = useState('all')
  const [whitelistFilter, setWhitelistFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [bulkLoading, setBulkLoading] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [selectedVendor, setSelectedVendor] = useState(null)
  const [editFormData, setEditFormData] = useState({})
  const [editLoading, setEditLoading] = useState(false)
  const [formData, setFormData] = useState({
    vendor_name: '',
    email: '',
    account_number: '',
    routing_number: '',
    contact_person: '',
    phone: '',
    bank_name: ''
  })
  const { user } = useAuth()
  const { success, error: showError } = useToast()

  // Fetch vendors
  useEffect(() => {
    const fetchVendors = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('token')
        const response = await fetch(`${API_BASE_URL}/api/v1/vendors?limit=100`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const data = await response.json()
          setAllVendors(data.items || [])
          setVendors(data.items || [])
        } else {
          setAllVendors([])
          setVendors([])
        }
      } catch (err) {
        console.error('Error fetching vendors:', err)
        setError('Failed to load vendors')
        setAllVendors([])
        setVendors([])
      } finally {
        setLoading(false)
      }
    }

    fetchVendors()
  }, [])

  // Apply filters
  useEffect(() => {
    let filtered = allVendors

    // Search filter
    if (search.trim()) {
      filtered = filtered.filter(v =>
        (v.name && v.name.toLowerCase().includes(search.toLowerCase())) ||
        (v.email && v.email.toLowerCase().includes(search.toLowerCase()))
      )
    }

    // KYC filter
    if (kycFilter !== 'all') {
      const kycVerified = kycFilter === 'verified'
      filtered = filtered.filter(v => v.kyc_verified === kycVerified)
    }

    // Whitelist filter
    if (whitelistFilter !== 'all') {
      const whitelisted = whitelistFilter === 'whitelisted'
      filtered = filtered.filter(v => v.whitelisted === whitelisted)
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(v => v.status === statusFilter)
    }

    setVendors(filtered)
  }, [search, kycFilter, whitelistFilter, statusFilter, allVendors])

  const handleAddVendor = async (e) => {
    e.preventDefault()
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/vendors`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          vendor_name: formData.vendor_name,
          email: formData.email,
          account_number: formData.account_number,
          routing_number: formData.routing_number,
          contact_person: formData.contact_person,
          phone: formData.phone,
          bank_name: formData.bank_name
        })
      })

      if (response.ok) {
        // Refresh vendors list
        const listResponse = await fetch(`${API_BASE_URL}/api/v1/vendors?limit=100`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        if (listResponse.ok) {
          const data = await listResponse.json()
          setVendors(data.items || [])
        }
        setShowForm(false)
        setFormData({
          vendor_name: '',
          email: '',
          account_number: '',
          routing_number: '',
          contact_person: '',
          phone: '',
          bank_name: ''
        })
        success('Vendor added successfully')
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to add vendor')
      }
    } catch (err) {
      console.error('Error adding vendor:', err)
      showError('Error adding vendor. Please try again.')
    }
  }

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to deactivate this vendor?')) {
      try {
        const token = localStorage.getItem('token')
        const response = await fetch(`${API_BASE_URL}/api/v1/vendors/${id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const listResponse = await fetch(`${API_BASE_URL}/api/v1/vendors?limit=100`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          })
          if (listResponse.ok) {
            const data = await listResponse.json()
            setVendors(data.items || [])
            setAllVendors(data.items || [])
            success('Vendor deactivated successfully')
          }
        } else {
          const errorData = await response.json()
          showError(errorData.detail || 'Failed to deactivate vendor')
        }
      } catch (err) {
        console.error('Error deactivating vendor:', err)
        showError('Error deactivating vendor. Please try again.')
      }
    }
  }

  // Toggle vendor selection
  const toggleSelection = (id) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  // Toggle select all
  const toggleSelectAll = () => {
    if (selectedIds.size === vendors.length && vendors.length > 0) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(vendors.map(v => v.id)))
    }
  }

  // Bulk whitelist
  const handleBulkWhitelist = async () => {
    if (selectedIds.size === 0) {
      showError('Please select at least one vendor')
      return
    }

    if (!confirm(`Whitelist ${selectedIds.size} vendor(s)?`)) return

    setBulkLoading(true)
    try {
      const token = localStorage.getItem('token')
      let successCount = 0

      for (const id of selectedIds) {
        try {
          const response = await fetch(`${API_BASE_URL}/api/v1/vendors/${id}/whitelist`, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ whitelisted: true })
          })

          if (response.ok) {
            successCount++
          }
        } catch (err) {
          console.error(`Error whitelisting vendor ${id}:`, err)
        }
      }

      // Refresh vendors list
      const listResponse = await fetch(`${API_BASE_URL}/api/v1/vendors?limit=100`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      if (listResponse.ok) {
        const data = await listResponse.json()
        setAllVendors(data.items || [])
        setVendors(data.items || [])
      }

      setSelectedIds(new Set())
      success(`Successfully whitelisted ${successCount} vendor(s)`)
    } catch (err) {
      console.error('Error in bulk whitelist:', err)
      showError('Error whitelisting vendors. Please try again.')
    } finally {
      setBulkLoading(false)
    }
  }

  const handleEdit = (vendor) => {
    setEditFormData({
      vendor_name: vendor.name,
      email: vendor.email,
      account_number: vendor.account_number || '',
      routing_number: vendor.routing_number || '',
      bank_name: vendor.bank_name || '',
      contact_person: vendor.contact_person || '',
      phone: vendor.phone || ''
    })
    setSelectedVendor(vendor)
    setShowEditModal(true)
  }

  const handleUpdateVendor = async () => {
    if (!editFormData.vendor_name || !editFormData.email) {
      showError('Vendor name and email are required')
      return
    }

    setEditLoading(true)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/vendors/${selectedVendor.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          vendor_name: editFormData.vendor_name,
          email: editFormData.email,
          account_number: editFormData.account_number,
          routing_number: editFormData.routing_number,
          bank_name: editFormData.bank_name,
          contact_person: editFormData.contact_person,
          phone: editFormData.phone
        })
      })

      if (response.ok) {
        // Refresh vendors list
        const listResponse = await fetch(`${API_BASE_URL}/api/v1/vendors?limit=100`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        if (listResponse.ok) {
          const data = await listResponse.json()
          setAllVendors(data.items || [])
          setVendors(data.items || [])
        }
        success('Vendor updated successfully')
        setShowEditModal(false)
        setEditFormData({})
        setSelectedVendor(null)
      } else {
        const error = await response.json()
        showError(error.detail || 'Failed to update vendor')
      }
    } catch (err) {
      console.error('Error updating vendor:', err)
      showError('Error updating vendor. Please try again.')
    } finally {
      setEditLoading(false)
    }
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
        <h1 className="page-title">Vendors</h1>
        <p className="page-subtitle">Manage your suppliers and payment recipients</p>
      </div>

      {/* Stats */}
      <div className="stats-grid" style={{ marginBottom: '2rem' }}>
        <div className="stat-card">
          <div className="stat-card-label">Total Vendors</div>
          <div className="stat-card-value">{vendors.length}</div>
          <div className="stat-card-change">Active vendors</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">KYC Verified</div>
          <div className="stat-card-value">{vendors.filter(v => v.kyc_verified).length}</div>
          <div className="stat-card-change">Compliance verified</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Whitelisted</div>
          <div className="stat-card-value">{vendors.filter(v => v.whitelisted).length}</div>
          <div className="stat-card-change">Approved for payment</div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '10px', color: 'var(--text-secondary)' }} />
            <input
              type="text"
              placeholder="Search vendors..."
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
            value={kycFilter}
            onChange={(e) => setKycFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              fontSize: '0.875rem',
              backgroundColor: 'white'
            }}
          >
            <option value="all">All KYC</option>
            <option value="verified">KYC Verified</option>
            <option value="unverified">KYC Unverified</option>
          </select>

          <select
            value={whitelistFilter}
            onChange={(e) => setWhitelistFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              fontSize: '0.875rem',
              backgroundColor: 'white'
            }}
          >
            <option value="all">All Whitelist</option>
            <option value="whitelisted">Whitelisted</option>
            <option value="not-whitelisted">Not Whitelisted</option>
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
            <option value="Inactive">Inactive</option>
          </select>

          <button
            onClick={() => {
              setSearch('')
              setKycFilter('all')
              setWhitelistFilter('all')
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

          <button
            onClick={() => setShowForm(!showForm)}
            className="btn btn-primary"
          >
            <Plus size={18} />
            Add Vendor
          </button>
        </div>
        <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          Showing {vendors.length} of {allVendors.length} vendors
        </div>
      </div>

      {/* Add Vendor Form */}
      {showForm && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <div className="card-header">
            <h2 className="card-title">Add New Vendor</h2>
          </div>

          <form onSubmit={handleAddVendor} style={{ padding: '1.5rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label>Vendor Name *</label>
                <input
                  type="text"
                  value={formData.vendor_name}
                  onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                  placeholder="Vendor Name"
                  required
                />
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="vendor@company.com"
                  required
                />
              </div>
              <div className="form-group">
                <label>Contact Person</label>
                <input
                  type="text"
                  value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  placeholder="Contact Person"
                />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="555-1234"
                />
              </div>
              <div className="form-group">
                <label>Account Number</label>
                <input
                  type="text"
                  value={formData.account_number}
                  onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                  placeholder="0000000000"
                />
              </div>
              <div className="form-group">
                <label>Routing Number</label>
                <input
                  type="text"
                  value={formData.routing_number}
                  onChange={(e) => setFormData({ ...formData, routing_number: e.target.value })}
                  placeholder="000000000"
                />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label>Bank Name</label>
                <input
                  type="text"
                  value={formData.bank_name}
                  onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                  placeholder="Bank Name"
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button type="submit" className="btn btn-primary">
                Add Vendor
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Action Toolbar */}
      {selectedIds.size > 0 && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          padding: '1rem',
          backgroundColor: '#ecfdf5',
          border: '1px solid #86efac',
          borderRadius: '8px',
          marginBottom: '1rem'
        }}>
          <span style={{ flex: 1, fontSize: '0.875rem', fontWeight: 600 }}>
            {selectedIds.size} vendor(s) selected
          </span>
          <button
            onClick={handleBulkWhitelist}
            disabled={bulkLoading}
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: bulkLoading ? 'not-allowed' : 'pointer',
              fontSize: '0.875rem',
              fontWeight: 600,
              opacity: bulkLoading ? 0.6 : 1
            }}
          >
            {bulkLoading ? 'Whitelisting...' : 'Whitelist Selected'}
          </button>
          <button
            onClick={() => setSelectedIds(new Set())}
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: 'white',
              color: '#374151',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.875rem',
              fontWeight: 600
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Vendors Table */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Vendors</h2>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{vendors.length} vendors</span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600, width: '40px' }}>
                  <input
                    type="checkbox"
                    checked={vendors.length > 0 && selectedIds.size === vendors.length}
                    onChange={toggleSelectAll}
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Vendor Name
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Email
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Account
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  KYC
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Whitelisted
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Status
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((vendor) => (
                <tr
                  key={vendor.id}
                  style={{
                    borderBottom: '1px solid var(--border)',
                    backgroundColor: selectedIds.has(vendor.id) ? '#ecfdf5' : 'transparent',
                    borderLeft: selectedIds.has(vendor.id) ? '3px solid #10b981' : 'none'
                  }}
                >
                  <td style={{ padding: '1rem', width: '40px', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(vendor.id)}
                      onChange={() => toggleSelection(vendor.id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>{vendor.name}</td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{vendor.email}</td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{vendor.account || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>
                    {vendor.kyc_verified ? (
                      <CheckCircle size={16} style={{ color: '#065f46' }} />
                    ) : (
                      <AlertCircle size={16} style={{ color: '#dc2626' }} />
                    )}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {vendor.whitelisted ? (
                      <CheckCircle size={16} style={{ color: '#065f46' }} />
                    ) : (
                      <AlertCircle size={16} style={{ color: '#dc2626' }} />
                    )}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      display: 'inline-block',
                      padding: '0.25rem 0.75rem',
                      borderRadius: '9999px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      backgroundColor: vendor.status === 'Active' ? '#ecfdf5' : '#fef3c7',
                      color: vendor.status === 'Active' ? '#065f46' : '#92400e'
                    }}>
                      {vendor.status}
                    </span>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {['tenant_admin', 'finance_manager', 'vendor_manager'].includes(user?.role?.toLowerCase()) && (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => handleEdit(vendor)}
                          className="icon-btn"
                          title="Edit Vendor"
                          style={{ cursor: 'pointer', backgroundColor: 'transparent', border: 'none', padding: '4px' }}
                        >
                          <Edit2 size={16} style={{ color: 'var(--accent)' }} />
                        </button>
                        <button
                          onClick={() => handleDelete(vendor.id)}
                          className="icon-btn"
                          title="Deactivate Vendor"
                          style={{ cursor: 'pointer', backgroundColor: 'transparent', border: 'none', padding: '4px' }}
                        >
                          <XCircle size={16} style={{ color: 'var(--danger)' }} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Vendor Modal */}
      {showEditModal && selectedVendor && (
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
            maxWidth: '600px',
            width: '90%',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>Edit Vendor</h2>
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditFormData({})
                  setSelectedVendor(null)
                }}
                style={{ backgroundColor: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.5rem' }}
              >
                <X size={24} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: '1.25rem' }}>
              {/* Vendor Name */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
                  Vendor Name *
                </label>
                <input
                  type="text"
                  value={editFormData.vendor_name || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, vendor_name: e.target.value })}
                  placeholder="Enter vendor name"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Email */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
                  Email *
                </label>
                <input
                  type="email"
                  value={editFormData.email || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                  placeholder="vendor@company.com"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Contact Person */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
                  Contact Person
                </label>
                <input
                  type="text"
                  value={editFormData.contact_person || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, contact_person: e.target.value })}
                  placeholder="Contact person name"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Phone */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
                  Phone
                </label>
                <input
                  type="tel"
                  value={editFormData.phone || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                  placeholder="555-1234"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Account Number */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
                  Account Number
                </label>
                <input
                  type="text"
                  value={editFormData.account_number || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, account_number: e.target.value })}
                  placeholder="0000000000"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Routing Number */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
                  Routing Number
                </label>
                <input
                  type="text"
                  value={editFormData.routing_number || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, routing_number: e.target.value })}
                  placeholder="000000000"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Bank Name */}
              <div>
                <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
                  Bank Name
                </label>
                <input
                  type="text"
                  value={editFormData.bank_name || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, bank_name: e.target.value })}
                  placeholder="Bank name"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '0.9375rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditFormData({})
                  setSelectedVendor(null)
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
                onClick={handleUpdateVendor}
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
                {editLoading ? 'Updating...' : 'Update Vendor'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
