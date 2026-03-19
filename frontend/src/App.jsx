import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate, Navigate, Link } from 'react-router-dom'
import { useState } from 'react'
import {
  Menu,
  X,
  Home,
  Send,
  CheckCircle,
  Settings as SettingsIcon,
  LogOut,
  Bell,
  User,
  ChevronDown,
  Building2,
  BarChart3,
  Zap
} from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import ToastContainer from './components/Toast'
import PaymentCreationForm from './components/payment_creation_form'

// Admin-only route wrapper
function AdminOnlyRoute({ children }) {
  const { user } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (user.role?.toLowerCase() !== 'tenant_admin') {
    // Redirect non-admins to dashboard
    return <Navigate to="/" replace />
  }

  return children
}
import Dashboard from './pages/Dashboard'
import PaymentsList from './pages/PaymentsList'
import Approvals from './pages/Approvals'
import Login from './pages/Login'
import Register from './pages/Register'
import VerifyEmail from './pages/VerifyEmail'
import ForgotPassword from './pages/ForgotPassword'
import Join from './pages/Join'
import Settings from './pages/Settings'
import Team from './pages/Team'
import Vendors from './pages/Vendors'
import AdminBatchSettlement from './pages/AdminBatchSettlement'
import SettlementDashboard from './pages/SettlementDashboard'
import './App.css'

function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [profileOpen, setProfileOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const allNavItems = [
    { path: '/', label: 'Dashboard', icon: Home, roles: ['tenant_admin', 'finance_manager', 'approver', 'director', 'accountant', 'viewer', 'cfo', 'auditor', 'vendor_manager'] },
    { path: '/payments', label: 'Payments', icon: Send, roles: ['tenant_admin', 'finance_manager', 'approver', 'director', 'accountant', 'viewer', 'cfo', 'auditor', 'vendor_manager'] },
    { path: '/payments/create', label: 'New Payment', icon: Send, roles: ['tenant_admin', 'finance_manager', 'cfo'] },
    { path: '/approvals', label: 'Approvals', icon: CheckCircle, roles: ['tenant_admin', 'approver', 'director', 'cfo'] },
    { path: '/settlements', label: 'Settlements', icon: BarChart3, roles: ['tenant_admin', 'finance_manager', 'director', 'cfo'] },
    { path: '/team', label: 'Team', icon: User, roles: ['tenant_admin', 'finance_manager', 'approver', 'director', 'accountant', 'viewer', 'cfo', 'auditor', 'vendor_manager'] },
    { path: '/vendors', label: 'Vendors', icon: Building2, roles: ['tenant_admin', 'finance_manager', 'approver', 'director', 'accountant', 'viewer', 'cfo', 'auditor', 'vendor_manager'] },
    { path: '/settings', label: 'Settings', icon: SettingsIcon, roles: ['tenant_admin'] }
  ]

  // Filter nav items based on user role
  const navItems = allNavItems.filter(item =>
    user && item.roles.includes(user.role?.toLowerCase())
  )

  const isActive = (path) => location.pathname === path

  // Check if user is admin
  const isAdmin = user && user.role?.toLowerCase() === 'tenant_admin'

  // Generate initials from user's full name
  const getInitials = (fullName) => {
    if (!fullName) return 'U'
    return fullName
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  // Handle logout
  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <div className="logo">
            <div className="logo-icon">💳</div>
            {sidebarOpen && <h1>PayFlow</h1>}
          </div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="toggle-btn"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
              title={item.label}
            >
              <item.icon size={20} />
              {sidebarOpen && <span>{item.label}</span>}
            </Link>
          ))}
        </nav>

        {sidebarOpen && (
          <div className="sidebar-footer">
            <button className="logout-btn" onClick={handleLogout}>
              <LogOut size={18} />
              <span>Logout</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="main-content">
        {/* Top Bar */}
        <header className="top-bar">
          <div className="top-bar-left">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="menu-toggle"
            >
              <Menu size={24} />
            </button>
            <div className="breadcrumb">
              <span>Dashboard</span>
            </div>
          </div>

          <div className="top-bar-right">
            <button className="icon-btn notification-btn">
              <Bell size={20} />
              <span className="badge">3</span>
            </button>

            <div className="profile-dropdown">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="profile-btn"
              >
                <div className="avatar">{getInitials(user?.full_name)}</div>
                <span>{user?.full_name || 'User'}</span>
                <ChevronDown size={16} />
              </button>

              {profileOpen && (
                <div className="dropdown-menu">
                  <button
                    onClick={() => {
                      navigate('/settings')
                      setProfileOpen(false)
                    }}
                    className="dropdown-item"
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      width: '100%',
                      textAlign: 'left',
                      padding: '0.75rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      color: 'inherit',
                      font: 'inherit'
                    }}
                  >
                    <User size={16} />
                    Profile
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => {
                        navigate('/settings')
                        setProfileOpen(false)
                      }}
                      className="dropdown-item"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        width: '100%',
                        textAlign: 'left',
                        padding: '0.75rem 1rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        color: 'inherit',
                        font: 'inherit'
                      }}
                    >
                      <SettingsIcon size={16} />
                      Settings
                    </button>
                  )}
                  <hr />
                  <button
                    onClick={handleLogout}
                    className="dropdown-item logout"
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      width: '100%',
                      textAlign: 'left',
                      padding: '0.75rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      color: 'inherit',
                      font: 'inherit'
                    }}
                  >
                    <LogOut size={16} />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="page-content">
          {children}
        </main>
      </div>
    </div>
  )
}

function App() {
  return (
    <Router>
      <ToastProvider>
        <AuthProvider>
        <Routes>
          {/* Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/join" element={<Join />} />

          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Layout>
                  <Dashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout>
                  <Dashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/payments"
            element={
              <ProtectedRoute>
                <Layout>
                  <PaymentsList />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/payments/create"
            element={
              <ProtectedRoute>
                <Layout>
                  <PaymentCreationForm />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/approvals"
            element={
              <ProtectedRoute>
                <Layout>
                  <Approvals />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/team"
            element={
              <ProtectedRoute>
                <Layout>
                  <Team />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendors"
            element={
              <ProtectedRoute>
                <Layout>
                  <Vendors />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settlements"
            element={
              <ProtectedRoute>
                <Layout>
                  <SettlementDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <AdminOnlyRoute>
                  <Layout>
                    <Settings />
                  </Layout>
                </AdminOnlyRoute>
              </ProtectedRoute>
            }
          />
          <Route path="/verify-email/:token" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Routes>
        <ToastContainer />
      </AuthProvider>
      </ToastProvider>
    </Router>
  )
}

export default App
