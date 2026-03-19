import React, { useState, useEffect } from 'react'
import { TrendingUp, Send, CheckCircle, AlertCircle, ArrowRight, Loader, Download, FileText } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { useAuth, API_BASE_URL } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { generateFinancialReport } from '../utils/exportUtils'

export default function Dashboard() {
  const { user } = useAuth()
  const { success } = useToast()
  const [dashboardData, setDashboardData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Chart colors
  const COLORS = ['#10b981', '#f59e0b', '#ef4444', '#6366f1', '#8b5cf6']
  const STATUS_COLORS = {
    'Created': '#3b82f6',
    'Validated': '#10b981',
    'Compliance Check': '#ec4899',
    'Fraud Analysis': '#f59e0b',
    'Awaiting Approval': '#6366f1',
    'Approved': '#06b6d4',
    'Processing': '#f59e0b',
    'Settled': '#10b981',
    'Failed': '#ef4444',
    'Cancelled': '#d4d4d8',
    'Pending': '#808080'
  }

  const getStatusBgColor = (status) => {
    const bgColors = {
      'Created': '#dbeafe',
      'Validated': '#d1fae5',
      'Compliance Check': '#fce7f3',
      'Fraud Analysis': '#fcd34d',
      'Awaiting Approval': '#fed7aa',
      'Approved': '#d1fae5',
      'Processing': '#fef3c7',
      'Settled': '#ecfdf5',
      'Failed': '#fee2e2',
      'Cancelled': '#f3f4f6',
      'Pending': '#f3f4f6'
    }
    return bgColors[status] || '#f3f4f6'
  }

  const getStatusTextColor = (status) => {
    const textColors = {
      'Created': '#0c4a6e',
      'Validated': '#065f46',
      'Compliance Check': '#831843',
      'Fraud Analysis': '#78350f',
      'Awaiting Approval': '#92400e',
      'Approved': '#065f46',
      'Processing': '#92400e',
      'Settled': '#065f46',
      'Failed': '#991b1b',
      'Cancelled': '#6b7280',
      'Pending': '#374151'
    }
    return textColors[status] || '#374151'
  }

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true)
        const token = localStorage.getItem('token')

        // Fetch dashboard data from backend
        const response = await fetch(`${API_BASE_URL}/api/v1/dashboard`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const data = await response.json()
          setDashboardData(data)
        } else {
          // If endpoint doesn't exist, use default data
          setDashboardData({
            total_payments: '$0',
            pending_approvals: 0,
            processed_today: '$0',
            failed_transactions: 0,
            recent_transactions: [],
            daily_payments: {},
            payment_status_distribution: [],
            top_vendors: []
          })
        }
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err)
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [])

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <Loader size={32} style={{ animation: 'spin 1s linear infinite' }} />
      </div>
    )
  }

  const stats = dashboardData || {
    total_payments: '$0',
    pending_approvals: 0,
    processed_today: '$0',
    failed_transactions: 0,
    recent_transactions: [],
    daily_payments: {},
    payment_status_distribution: [],
    top_vendors: []
  }

  // Prepare data for charts
  const chartData = Object.entries(stats.daily_payments || {}).map(([date, data]) => ({
    date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    amount: data.amount,
    count: data.count
  })).slice(-14) // Last 14 days for cleaner chart

  const statusData = (stats.payment_status_distribution || []).map(item => ({
    name: item.status,
    value: item.count,
    amount: item.amount
  }))

  const vendorData = (stats.top_vendors || []).map(vendor => ({
    name: vendor.name && vendor.name.length > 15 ? vendor.name.substring(0, 15) + '...' : vendor.name,
    fullName: vendor.name,
    count: vendor.count,
    amount: vendor.amount
  }))

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%' }}>
          <div>
            <h1 className="page-title">Dashboard</h1>
            <p className="page-subtitle">
              Welcome, {user?.full_name || 'User'}! Here's your {user?.company_name || 'company'} payment overview
            </p>
          </div>
          <button
            onClick={() => {
              generateFinancialReport(stats, 'financial-report')
              success('Financial report generated')
            }}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#6366f1',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '0.875rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              whiteSpace: 'nowrap'
            }}
          >
            <FileText size={18} />
            Generate Report
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-card-label">Total Payments</div>
          <div className="stat-card-value">{stats.total_payments}</div>
          <div className="stat-card-change positive">↑ 12% from last month</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-label">Pending Approvals</div>
          <div className="stat-card-value">{stats.pending_approvals}</div>
          <div className="stat-card-change">Awaiting review</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-label">Processed Today</div>
          <div className="stat-card-value">{stats.processed_today}</div>
          <div className="stat-card-change positive">✓ On schedule</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-label">Failed Transactions</div>
          <div className="stat-card-value">{stats.failed_transactions}</div>
          <div className="stat-card-change negative">Requires action</div>
        </div>
      </div>

      {/* Charts Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Payment Trends Chart */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Payment Trends (Last 14 Days)</h2>
          </div>
          <div style={{ padding: '1rem' }}>
            {chartData && chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" stroke="var(--text-secondary)" style={{ fontSize: '0.875rem' }} />
                  <YAxis stroke="var(--text-secondary)" style={{ fontSize: '0.875rem' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: 'white', border: '1px solid var(--border)', borderRadius: '8px' }}
                    formatter={(value) => `$${value.toLocaleString()}`}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="amount" stroke="#10b981" strokeWidth={2} dot={{ fill: '#10b981', r: 4 }} name="Amount ($)" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                No payment data available
              </div>
            )}
          </div>
        </div>

        {/* Payment Status Distribution */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Payment Status Distribution</h2>
          </div>
          <div style={{ padding: '1rem' }}>
            {statusData && statusData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name} (${value})`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.name] || COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `${value} transactions`} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                No status data available
              </div>
            )}
          </div>
        </div>

        {/* Top Vendors */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Top Vendors by Amount</h2>
          </div>
          <div style={{ padding: '1rem' }}>
            {vendorData && vendorData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={vendorData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" style={{ fontSize: '0.75rem' }} />
                  <YAxis stroke="var(--text-secondary)" style={{ fontSize: '0.875rem' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: 'white', border: '1px solid var(--border)', borderRadius: '8px' }}
                    formatter={(value) => `$${value.toLocaleString()}`}
                    labelFormatter={(label) => `Amount`}
                  />
                  <Bar dataKey="amount" fill="#6366f1" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                No vendor data available
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Recent Transactions</h2>
          <a href="/payments" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600, fontSize: '0.875rem' }}>
            View all
          </a>
        </div>

        <div style={{ overflowX: 'auto' }}>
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
                  Status
                </th>
                <th style={{ textAlign: 'left', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 600 }}>
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {(stats.recent_transactions && stats.recent_transactions.length > 0
                ? stats.recent_transactions
                : [
                  { id: 'No transactions yet', recipient: '-', amount: '$0', status: 'N/A', date: '-' },
                ]
              ).map((tx) => (
                <tr key={tx.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>{tx.id}</td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{tx.recipient}</td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>{tx.amount}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      display: 'inline-block',
                      padding: '0.25rem 0.75rem',
                      borderRadius: '9999px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      backgroundColor: getStatusBgColor(tx.status),
                      color: getStatusTextColor(tx.status)
                    }}>
                      {tx.status}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{tx.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Actions */}
      <div style={{ marginTop: '2rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
        <a href="/payments/create" style={{ textDecoration: 'none' }}>
          <div className="card" style={{ cursor: 'pointer', transition: 'all 0.2s' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white'
              }}>
                <Send size={24} />
              </div>
              <div>
                <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>New Payment</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Create payment</div>
              </div>
            </div>
          </div>
        </a>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #06b6d4, #00d9ff)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white'
            }}>
              <CheckCircle size={24} />
            </div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{stats.pending_approvals} Pending</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Awaiting approval</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white'
            }}>
              <AlertCircle size={24} />
            </div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{stats.failed_transactions} Issues</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Need attention</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
