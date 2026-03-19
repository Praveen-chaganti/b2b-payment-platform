import React, { useState, useEffect } from 'react'
import { Settings as SettingsIcon, Users, Building, Lock, CreditCard, FileText, Loader, Shield, Workflow, X, Plus, Edit2, Trash2 } from 'lucide-react'
import { useAuth, API_BASE_URL } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import MFASetup from '../components/MFASetup'
import '../styles/Settings.css'

export default function Settings() {
  const [activeTab, setActiveTab] = useState('account')

  const tabs = [
    { id: 'account', label: 'Account', icon: Lock },
    { id: 'company', label: 'Company', icon: Building },
    { id: 'bank', label: 'Bank Account', icon: CreditCard },
    { id: 'kyc', label: 'KYC', icon: FileText },
    { id: 'approval-workflows', label: 'Approval Workflows', icon: Workflow },
    { id: 'mfa', label: 'Security', icon: Shield },
  ]

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Manage your account and company settings</p>
      </div>

      <div className="settings-container">
        {/* Sidebar */}
        <div className="settings-sidebar">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
            >
              <tab.icon size={20} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="settings-content">
          {activeTab === 'account' && <AccountSettings />}
          {activeTab === 'company' && <CompanySettings />}
          {activeTab === 'bank' && <BankSettings />}
          {activeTab === 'kyc' && <KYCSettings />}
          {activeTab === 'approval-workflows' && <ApprovalWorkflowsSettings />}
          {activeTab === 'mfa' && <MFASetup />}
        </div>
      </div>
    </div>
  )
}

function AccountSettings() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
  })

  useEffect(() => {
    fetchAccountSettings()
  }, [])

  const fetchAccountSettings = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/settings/account`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        setFormData({
          full_name: data.full_name || '',
          email: data.email || '',
          phone: data.phone || '',
        })
      }
    } catch (err) {
      console.error('Error fetching account settings:', err)
      showError('Failed to load account settings')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/settings/account`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        success('Account settings updated successfully')
        // Refresh the data after successful save
        await fetchAccountSettings()
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to update account settings')
      }
    } catch (err) {
      console.error('Error saving account settings:', err)
      showError('Error saving account settings. Please try again.')
    } finally {
      setSaving(false)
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
    <div className="settings-card">
      <h2 className="settings-title">Account Settings</h2>

      <form className="settings-form" onSubmit={handleSave}>
        <div className="form-group">
          <label>Full Name</label>
          <input
            type="text"
            value={formData.full_name}
            onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>Email Address</label>
          <input type="email" value={formData.email} disabled style={{ opacity: 0.6 }} />
          <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.5rem' }}>
            Email cannot be changed. Contact support if needed.
          </p>
        </div>

        <div className="form-group">
          <label>Phone Number</label>
          <input
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder="+1 (555) 123-4567"
          />
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}

function CompanySettings() {
  const { success, error: showError } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    company_name: '',
    website: '',
    industry: '',
    employee_count: '',
  })

  useEffect(() => {
    fetchCompanySettings()
  }, [])

  const fetchCompanySettings = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/settings/company`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        setFormData({
          company_name: data.company_name || '',
          website: data.website || '',
          industry: data.industry || '',
          employee_count: data.employee_count || '',
        })
      }
    } catch (err) {
      console.error('Error fetching company settings:', err)
      showError('Failed to load company settings')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/settings/company`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        success('Company settings updated successfully')
        // Refresh the data after successful save
        await fetchCompanySettings()
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to update company settings')
      }
    } catch (err) {
      console.error('Error saving company settings:', err)
      showError('Error saving company settings. Please try again.')
    } finally {
      setSaving(false)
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
    <div className="settings-card">
      <h2 className="settings-title">Company Information</h2>

      <form className="settings-form" onSubmit={handleSave}>
        <div className="form-group">
          <label>Company Name</label>
          <input type="text" value={formData.company_name} disabled style={{ opacity: 0.6 }} />
        </div>

        <div className="form-group">
          <label>Website</label>
          <input
            type="url"
            value={formData.website}
            onChange={(e) => setFormData({ ...formData, website: e.target.value })}
            placeholder="https://example.com"
          />
        </div>

        <div className="form-group">
          <label>Industry</label>
          <input
            type="text"
            value={formData.industry}
            onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
            placeholder="e.g., Technology, Manufacturing"
          />
        </div>

        <div className="form-group">
          <label>Employee Count</label>
          <input
            type="text"
            value={formData.employee_count}
            onChange={(e) => setFormData({ ...formData, employee_count: e.target.value })}
            placeholder="e.g., 101-500"
          />
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}

function BankSettings() {
  const { success, error: showError } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    bank_name: '',
    account_number: '',
    routing_number: '',
    account_holder: '',
  })

  useEffect(() => {
    fetchBankSettings()
  }, [])

  const fetchBankSettings = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/settings/bank`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        setFormData({
          bank_name: data.bank_name || '',
          account_number: data.account_number || '',
          routing_number: data.routing_number || '',
          account_holder: data.account_holder || '',
        })
      }
    } catch (err) {
      console.error('Error fetching bank settings:', err)
      showError('Failed to load bank settings')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/settings/bank`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        success('Bank settings updated successfully')
        // Refresh the data after successful save
        await fetchBankSettings()
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to update bank settings')
      }
    } catch (err) {
      console.error('Error saving bank settings:', err)
      showError('Error saving bank settings. Please try again.')
    } finally {
      setSaving(false)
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
    <div className="settings-card">
      <h2 className="settings-title">Bank Account</h2>

      <form className="settings-form" onSubmit={handleSave}>
        <div className="form-group">
          <label>Bank Name</label>
          <input
            type="text"
            value={formData.bank_name}
            onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
            placeholder="e.g., First National Bank"
          />
        </div>

        <div className="form-group">
          <label>Account Number</label>
          <input
            type="text"
            value={formData.account_number}
            onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
            placeholder="•••••••••"
          />
        </div>

        <div className="form-group">
          <label>Routing Number</label>
          <input
            type="text"
            value={formData.routing_number}
            onChange={(e) => setFormData({ ...formData, routing_number: e.target.value })}
            placeholder="•••••••••"
          />
        </div>

        <div className="form-group">
          <label>Account Holder</label>
          <input
            type="text"
            value={formData.account_holder}
            onChange={(e) => setFormData({ ...formData, account_holder: e.target.value })}
            placeholder="Account holder name"
          />
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}

function KYCSettings() {
  const { success, error: showError } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    business_type: '',
    tax_id: '',
    annual_volume: '',
  })

  useEffect(() => {
    fetchKYCSettings()
  }, [])

  const fetchKYCSettings = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/settings/kyc`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        setFormData({
          business_type: data.business_type || '',
          tax_id: data.tax_id || '',
          annual_volume: data.annual_volume || '',
        })
      }
    } catch (err) {
      console.error('Error fetching KYC settings:', err)
      showError('Failed to load KYC settings')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/settings/kyc`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        success('KYC settings updated successfully')
        // Refresh the data after successful save
        await fetchKYCSettings()
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to update KYC settings')
      }
    } catch (err) {
      console.error('Error saving KYC settings:', err)
      showError('Error saving KYC settings. Please try again.')
    } finally {
      setSaving(false)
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
    <div className="settings-card">
      <h2 className="settings-title">KYC Verification</h2>

      <form className="settings-form" onSubmit={handleSave}>
        <div className="form-group">
          <label>Business Type</label>
          <input
            type="text"
            value={formData.business_type}
            onChange={(e) => setFormData({ ...formData, business_type: e.target.value })}
            placeholder="e.g., Corporation, LLC, Partnership"
          />
        </div>

        <div className="form-group">
          <label>Tax ID</label>
          <input
            type="text"
            value={formData.tax_id}
            onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
            placeholder="e.g., 12-3456789"
          />
        </div>

        <div className="form-group">
          <label>Annual Volume</label>
          <input
            type="text"
            value={formData.annual_volume}
            onChange={(e) => setFormData({ ...formData, annual_volume: e.target.value })}
            placeholder="e.g., 1m-5m"
          />
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}

function ApprovalWorkflowsSettings() {
  const { success, error: showError } = useToast()
  const [loading, setLoading] = useState(true)
  const [workflows, setWorkflows] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [editingWorkflow, setEditingWorkflow] = useState(null)
  const [filterPaymentType, setFilterPaymentType] = useState('all')

  const [formData, setFormData] = useState({
    payment_type: 'ach',
    min_amount: 0,
    max_amount: '',
    requires_approval: true,
    auto_approve_enabled: false,
    required_approver_roles: [],
    approver_count: 1,
    auto_approve_max_fraud_score: 30,
    require_compliance_check: true,
  })

  const paymentTypes = ['ach', 'wire', 'rtp', 'swift', 'card', 'bill_pay']
  const availableRoles = [
    'tenant_admin', 'finance_manager', 'approver', 'director',
    'accountant', 'cfo', 'auditor', 'vendor_manager'
  ]

  useEffect(() => {
    fetchWorkflows()
  }, [])

  const fetchWorkflows = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/approval-workflows`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        setWorkflows(data.workflows || [])
      } else {
        showError('Failed to load approval workflows')
      }
    } catch (err) {
      console.error('Error fetching workflows:', err)
      showError('Error loading approval workflows')
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({
      payment_type: 'ach',
      min_amount: 0,
      max_amount: '',
      requires_approval: true,
      auto_approve_enabled: false,
      required_approver_roles: [],
      approver_count: 1,
      auto_approve_max_fraud_score: 30,
      require_compliance_check: true,
    })
    setEditingWorkflow(null)
  }

  const handleOpenModal = (workflow = null) => {
    if (workflow) {
      setEditingWorkflow(workflow)
      setFormData({
        payment_type: workflow.payment_type,
        min_amount: workflow.min_amount,
        max_amount: workflow.max_amount || '',
        requires_approval: workflow.requires_approval,
        auto_approve_enabled: workflow.auto_approve_enabled,
        required_approver_roles: workflow.required_approver_roles || [],
        approver_count: workflow.approver_count,
        auto_approve_max_fraud_score: workflow.auto_approve_max_fraud_score,
        require_compliance_check: workflow.require_compliance_check,
      })
    } else {
      resetForm()
    }
    setShowModal(true)
  }

  const handleCloseModal = () => {
    setShowModal(false)
    resetForm()
  }

  const handleRoleToggle = (role) => {
    setFormData({
      ...formData,
      required_approver_roles: formData.required_approver_roles.includes(role)
        ? formData.required_approver_roles.filter(r => r !== role)
        : [...formData.required_approver_roles, role]
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()

    if (!formData.payment_type) {
      showError('Payment type is required')
      return
    }

    if (formData.min_amount < 0) {
      showError('Min amount must be >= 0')
      return
    }

    if (formData.max_amount && parseFloat(formData.max_amount) < formData.min_amount) {
      showError('Max amount must be >= min amount')
      return
    }

    try {
      const token = localStorage.getItem('token')
      const method = editingWorkflow ? 'PUT' : 'POST'
      const url = editingWorkflow
        ? `${API_BASE_URL}/api/v1/approval-workflows/${editingWorkflow.workflow_id}`
        : `${API_BASE_URL}/api/v1/approval-workflows`

      const body = {
        ...formData,
        min_amount: parseFloat(formData.min_amount),
        max_amount: formData.max_amount ? parseFloat(formData.max_amount) : null,
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      })

      if (response.ok) {
        success(editingWorkflow ? 'Workflow updated' : 'Workflow created')
        await fetchWorkflows()
        handleCloseModal()
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to save workflow')
      }
    } catch (err) {
      console.error('Error saving workflow:', err)
      showError('Error saving workflow')
    }
  }

  const handleDelete = async (workflowId) => {
    if (!window.confirm('Are you sure you want to delete this workflow?')) {
      return
    }

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/approval-workflows/${workflowId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        success('Workflow deleted')
        await fetchWorkflows()
      } else {
        showError('Failed to delete workflow')
      }
    } catch (err) {
      console.error('Error deleting workflow:', err)
      showError('Error deleting workflow')
    }
  }

  const filteredWorkflows = filterPaymentType === 'all'
    ? workflows
    : workflows.filter(w => w.payment_type === filterPaymentType)

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <Loader size={32} style={{ animation: 'spin 1s linear infinite' }} />
      </div>
    )
  }

  return (
    <div className="settings-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 className="settings-title">Approval Workflows</h2>
        <button
          onClick={() => handleOpenModal()}
          className="btn btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Plus size={18} />
          New Workflow
        </button>
      </div>

      {/* Filter */}
      <div style={{ marginBottom: '1.5rem' }}>
        <label style={{ fontWeight: '500', marginRight: '0.5rem' }}>Filter by Payment Type:</label>
        <select
          value={filterPaymentType}
          onChange={(e) => setFilterPaymentType(e.target.value)}
          style={{
            padding: '0.5rem',
            borderRadius: '4px',
            border: '1px solid #e5e7eb',
            fontFamily: 'inherit'
          }}
        >
          <option value="all">All Payment Types</option>
          {paymentTypes.map(pt => (
            <option key={pt} value={pt}>
              {pt.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Workflows Table */}
      {filteredWorkflows.length === 0 ? (
        <div style={{
          padding: '2rem',
          textAlign: 'center',
          backgroundColor: '#f3f4f6',
          borderRadius: '8px',
          color: '#6b7280'
        }}>
          <p>No approval workflows configured yet.</p>
          <button
            onClick={() => handleOpenModal()}
            style={{ marginTop: '1rem', color: '#3b82f6', cursor: 'pointer', background: 'none', border: 'none', textDecoration: 'underline' }}
          >
            Create your first workflow
          </button>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '600' }}>Payment Type</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '600' }}>Amount Range</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '600' }}>Auto-Approve</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '600' }}>Required Approvers</th>
                <th style={{ padding: '1rem', textAlign: 'center', fontWeight: '600' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredWorkflows.map(workflow => (
                <tr key={workflow.workflow_id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: '1rem' }}>{workflow.payment_type.toUpperCase()}</td>
                  <td style={{ padding: '1rem' }}>
                    ${workflow.min_amount.toLocaleString()} - {workflow.max_amount ? `$${workflow.max_amount.toLocaleString()}` : 'Unlimited'}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      display: 'inline-block',
                      padding: '0.25rem 0.75rem',
                      borderRadius: '4px',
                      fontSize: '0.875rem',
                      fontWeight: '500',
                      backgroundColor: workflow.auto_approve_enabled ? '#d1fae5' : '#fee2e2',
                      color: workflow.auto_approve_enabled ? '#065f46' : '#991b1b'
                    }}>
                      {workflow.auto_approve_enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {workflow.requires_approval ? (
                      <span style={{ fontSize: '0.875rem' }}>
                        {workflow.required_approver_roles.join(', ') || 'None'}
                      </span>
                    ) : (
                      <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>Not required</span>
                    )}
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'center' }}>
                    <button
                      onClick={() => handleOpenModal(workflow)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#3b82f6',
                        cursor: 'pointer',
                        marginRight: '0.5rem',
                        padding: '0.25rem 0.5rem'
                      }}
                      title="Edit workflow"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleDelete(workflow.workflow_id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ef4444',
                        cursor: 'pointer',
                        padding: '0.25rem 0.5rem'
                      }}
                      title="Delete workflow"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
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
            borderRadius: '8px',
            padding: '2rem',
            maxWidth: '600px',
            width: '90%',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 20px 25px rgba(0, 0, 0, 0.15)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '600' }}>
                {editingWorkflow ? 'Edit Workflow' : 'Create Workflow'}
              </h3>
              <button
                onClick={handleCloseModal}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label>Payment Type *</label>
                <select
                  value={formData.payment_type}
                  onChange={(e) => setFormData({ ...formData, payment_type: e.target.value })}
                  required
                >
                  {paymentTypes.map(pt => (
                    <option key={pt} value={pt}>{pt.toUpperCase()}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label>Min Amount ($) *</label>
                  <input
                    type="number"
                    value={formData.min_amount}
                    onChange={(e) => setFormData({ ...formData, min_amount: parseFloat(e.target.value) || 0 })}
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Max Amount ($)</label>
                  <input
                    type="number"
                    value={formData.max_amount}
                    onChange={(e) => setFormData({ ...formData, max_amount: e.target.value })}
                    min="0"
                    step="0.01"
                    placeholder="Leave empty for unlimited"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.requires_approval}
                    onChange={(e) => setFormData({ ...formData, requires_approval: e.target.checked })}
                  />
                  {' '}Requires Approval
                </label>
              </div>

              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.auto_approve_enabled}
                    onChange={(e) => setFormData({ ...formData, auto_approve_enabled: e.target.checked })}
                  />
                  {' '}Enable Auto-Approval
                </label>
              </div>

              {formData.requires_approval && (
                <>
                  <div className="form-group">
                    <label>Required Approver Roles:</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.5rem' }}>
                      {availableRoles.map(role => (
                        <label key={role} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={formData.required_approver_roles.includes(role)}
                            onChange={() => handleRoleToggle(role)}
                          />
                          {role}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Number of Approvers Needed *</label>
                    <input
                      type="number"
                      value={formData.approver_count}
                      onChange={(e) => setFormData({ ...formData, approver_count: parseInt(e.target.value) || 1 })}
                      min="1"
                      max="5"
                      required
                    />
                  </div>
                </>
              )}

              {formData.auto_approve_enabled && (
                <>
                  <div className="form-group">
                    <label>Max Fraud Score for Auto-Approval (0-100) *</label>
                    <input
                      type="number"
                      value={formData.auto_approve_max_fraud_score}
                      onChange={(e) => setFormData({ ...formData, auto_approve_max_fraud_score: parseInt(e.target.value) || 30 })}
                      min="0"
                      max="100"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      <input
                        type="checkbox"
                        checked={formData.require_compliance_check}
                        onChange={(e) => setFormData({ ...formData, require_compliance_check: e.target.checked })}
                      />
                      {' '}Require Compliance Check
                    </label>
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
                <button type="submit" className="btn btn-primary">
                  {editingWorkflow ? 'Update' : 'Create'} Workflow
                </button>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="btn"
                  style={{ backgroundColor: '#e5e7eb', color: '#374151' }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
