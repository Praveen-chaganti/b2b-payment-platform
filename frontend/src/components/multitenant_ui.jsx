/**
 * B2B Payment Platform - Role-Based UI Components
 * Shows different screens based on user role and tenant
 */

import React, { useState } from 'react';
import {
  Home, Send, Check, Users, BarChart3, Shield, Settings, CreditCard,
  Plus, Upload, Menu, X, User, LogOut, Bell
} from 'lucide-react';

// ============= User Context (Authentication) =============

const UserContext = React.createContext();

const MOCK_USERS = {
  admin: {
    user_id: "user_001",
    email: "sarah@techstartup.com",
    full_name: "Sarah Chen",
    role: "TENANT_ADMIN",
    tenant_id: "tenant_startup_001",
    company: "TechStartup Inc",
    approval_limit: Infinity,
    permissions: ["all"]
  },
  manager: {
    user_id: "user_002",
    email: "jennifer@manufacturing.com",
    full_name: "Jennifer Rodriguez",
    role: "FINANCE_MANAGER",
    tenant_id: "tenant_manufacturing_001",
    company: "Manufacturing Corp",
    approval_limit: 10000,
    permissions: ["create_payment", "view_payment", "bulk_upload"]
  },
  approver: {
    user_id: "user_003",
    email: "robert@globalbank.com",
    full_name: "Robert Martinez",
    role: "DIRECTOR",
    tenant_id: "tenant_globalbank_001",
    company: "Global Bank Corp",
    approval_limit: 500000,
    permissions: ["approve_payment", "view_payment"]
  },
  accountant: {
    user_id: "user_004",
    email: "alice@techstartup.com",
    full_name: "Alice Thompson",
    role: "ACCOUNTANT",
    tenant_id: "tenant_startup_001",
    company: "TechStartup Inc",
    approval_limit: 0,
    permissions: ["view_payment", "export_report"]
  }
};

// ============= Navigation Component (Different for each role) =============

function Navigation({ user, currentPage, setCurrentPage }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const getNavigation = (role) => {
    const navMap = {
      TENANT_ADMIN: [
        { label: "Dashboard", icon: Home, url: "dashboard" },
        { label: "Create Payment", icon: Plus, url: "create", highlight: true },
        { label: "Payments", icon: Send, url: "payments" },
        { label: "Bulk Upload", icon: Upload, url: "bulk" },
        { label: "Approvals", icon: Check, url: "approvals", badge: "3" },
        { label: "Vendors", icon: Users, url: "vendors" },
        { label: "Reports", icon: BarChart3, url: "reports" },
        { label: "Compliance", icon: Shield, url: "compliance" },
        { label: "Team", icon: Users, url: "team" },
        { label: "Settings", icon: Settings, url: "settings" }
      ],
      FINANCE_MANAGER: [
        { label: "Dashboard", icon: Home, url: "dashboard" },
        { label: "Create Payment", icon: Plus, url: "create", highlight: true },
        { label: "My Payments", icon: Send, url: "payments" },
        { label: "Bulk Upload", icon: Upload, url: "bulk" },
        { label: "Vendors", icon: Users, url: "vendors" },
        { label: "Reports", icon: BarChart3, url: "reports" }
      ],
      DIRECTOR: [
        { label: "Dashboard", icon: Home, url: "dashboard" },
        { label: "Approval Queue", icon: Check, url: "approvals", badge: "12", highlight: true },
        { label: "Payments", icon: Send, url: "payments" },
        { label: "Reports", icon: BarChart3, url: "reports" }
      ],
      ACCOUNTANT: [
        { label: "Dashboard", icon: Home, url: "dashboard" },
        { label: "Payments", icon: Send, url: "payments" },
        { label: "Reports", icon: BarChart3, url: "reports" }
      ]
    };

    return navMap[role] || navMap.ACCOUNTANT;
  };

  const navigation = getNavigation(user.role);

  return (
    <nav className="bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-8">
            {/* Logo */}
            <div className="font-bold text-xl text-blue-900">
              PaymentFlow
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex gap-1">
              {navigation.map((item) => (
                <button
                  key={item.url}
                  onClick={() => setCurrentPage(item.url)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${
                    currentPage === item.url
                      ? "bg-blue-100 text-blue-900 font-semibold"
                      : "text-gray-700 hover:bg-gray-100"
                  } ${item.highlight ? "ring-2 ring-blue-500" : ""}`}
                >
                  <item.icon size={18} />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="ml-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Right Side: User Menu & Mobile Menu */}
          <div className="flex items-center gap-4">
            {/* Notifications */}
            <button className="relative p-2 hover:bg-gray-100 rounded-lg">
              <Bell size={20} className="text-gray-600" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
            </button>

            {/* User Menu */}
            <div className="relative group">
              <button className="flex items-center gap-2 px-4 py-2 hover:bg-gray-100 rounded-lg">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <User size={18} className="text-blue-900" />
                </div>
                <span className="hidden sm:block text-sm font-medium text-gray-700">
                  {user.full_name.split(" ")[0]}
                </span>
              </button>

              {/* Dropdown */}
              <div className="hidden group-hover:block absolute right-0 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                <div className="p-4 border-b">
                  <p className="font-semibold text-gray-900">{user.full_name}</p>
                  <p className="text-sm text-gray-500">{user.email}</p>
                  <p className="text-xs text-gray-400 mt-1">{user.role.replace(/_/g, " ")}</p>
                </div>
                <button className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm">
                  Profile
                </button>
                {user.role === "TENANT_ADMIN" && (
                  <button className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm">
                    Settings
                  </button>
                )}
                <button className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm border-t text-red-600">
                  Sign Out
                </button>
              </div>
            </div>

            {/* Mobile Menu Toggle */}
            <button className="md:hidden p-2 hover:bg-gray-100 rounded-lg">
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 flex flex-col gap-2">
            {navigation.map((item) => (
              <button
                key={item.url}
                onClick={() => {
                  setCurrentPage(item.url);
                  setMobileMenuOpen(false);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-left ${
                  currentPage === item.url
                    ? "bg-blue-100 text-blue-900 font-semibold"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <item.icon size={18} />
                <span>{item.label}</span>
                {item.badge && <span className="ml-auto text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">{item.badge}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}

// ============= Role-Based Dashboard Component =============

function RoleBasedDashboard({ user }) {
  const getDashboard = (role) => {
    switch (role) {
      case "TENANT_ADMIN":
        return <AdminDashboard user={user} />;
      case "FINANCE_MANAGER":
        return <ManagerDashboard user={user} />;
      case "DIRECTOR":
        return <ApproverDashboard user={user} />;
      case "ACCOUNTANT":
        return <AccountantDashboard user={user} />;
      default:
        return <ViewerDashboard user={user} />;
    }
  };

  return getDashboard(user.role);
}

// Admin Dashboard
function AdminDashboard({ user }) {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-blue-900">Executive Dashboard</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <KpiCard title="Total Processed" value="$287,500" trend="+12.5%" />
        <KpiCard title="Pending Approval" value="$40,750" trend="3 payments" />
        <KpiCard title="Compliance Score" value="98%" trend="Excellent" />
        <KpiCard title="Active Users" value="12" trend="+2 this month" />
      </div>

      {/* Tables & Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-xl font-bold mb-4">Recent Payments</h2>
          <PaymentTable limit={5} editable />
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-xl font-bold mb-4">Approval Queue</h2>
          <ApprovalList limit={5} />
        </div>
      </div>

      {/* Settings Access */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-900">
          <Settings size={16} className="inline mr-2" />
          Admin Access: You can manage users, configure settings, and view all company data.
        </p>
      </div>
    </div>
  );
}

// Finance Manager Dashboard
function ManagerDashboard({ user }) {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-blue-900">Payments Dashboard</h1>
        <button className="px-6 py-2 bg-blue-900 text-white rounded-lg font-semibold hover:opacity-90 flex items-center gap-2">
          <Plus size={20} /> New Payment
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard title="Created Today" value="5" subtitle="payments" />
        <KpiCard title="Awaiting Approval" value="$40,750" subtitle="3 payments" />
        <KpiCard title="Settled This Week" value="$287,500" subtitle="15 payments" />
      </div>

      {/* Payment Table */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-xl font-bold mb-4">My Payments</h2>
        <PaymentTable limit={10} editable={false} />
      </div>

      {/* Vendor Quick Access */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-xl font-bold mb-4">Recent Vendors</h2>
          <VendorQuickList />
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-xl font-bold mb-4">Monthly Summary</h2>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">Total Payments</span>
              <span className="font-bold">$287,500</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Count</span>
              <span className="font-bold">23</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Average</span>
              <span className="font-bold">$12,500</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Approver Dashboard
function ApproverDashboard({ user }) {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-blue-900">Approval Queue</h1>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard title="Awaiting Your Approval" value="12" subtitle="$1.2M total" highlight />
        <KpiCard title="Approved Today" value="8" subtitle="$450K" />
        <KpiCard title="Overdue" value="2" subtitle="requires action" warning />
      </div>

      {/* Approval Queue */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-xl font-bold mb-4">Pending Approvals (Your Limit: ${user.approval_limit.toLocaleString()})</h2>
        <ApprovalQueue userLimit={user.approval_limit} />
      </div>

      {/* Hidden: Create Payment, Settings, etc */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center text-gray-600">
        <p className="text-sm">
          Your role is approval-focused. Contact your admin for other functions.
        </p>
      </div>
    </div>
  );
}

// Accountant Dashboard
function AccountantDashboard({ user }) {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-blue-900">Payment Reporting</h1>

      {/* Read-only Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard title="Total (Month)" value="$287,500" subtitle="23 payments" readonly />
        <KpiCard title="Average" value="$12,500" subtitle="per payment" readonly />
        <KpiCard title="Settlement Rate" value="95%" subtitle="within SLA" readonly />
      </div>

      {/* Payments Table (Read-only) */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-xl font-bold mb-4">Payments (Read-only)</h2>
        <PaymentTable limit={10} readonly={true} />
      </div>

      {/* Export Options */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-xl font-bold mb-4">Export & Reports</h2>
        <div className="space-y-2">
          <button className="w-full text-left px-4 py-2 hover:bg-gray-100 rounded border border-gray-200 text-sm">
            📄 Export Monthly Summary (PDF)
          </button>
          <button className="w-full text-left px-4 py-2 hover:bg-gray-100 rounded border border-gray-200 text-sm">
            📊 Export Vendor Reconciliation (Excel)
          </button>
          <button className="w-full text-left px-4 py-2 hover:bg-gray-100 rounded border border-gray-200 text-sm">
            📋 Export Transaction List (CSV)
          </button>
        </div>
      </div>

      {/* Limited Access */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-center text-amber-900">
        <p className="text-sm">
          Your account is read-only. Limited to viewing and exporting data.
        </p>
      </div>
    </div>
  );
}

// Viewer Dashboard
function ViewerDashboard({ user }) {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-blue-900">Payment Overview</h1>
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <p className="text-gray-600">Limited view available. Contact your admin for more access.</p>
      </div>
    </div>
  );
}

// ============= Reusable Components =============

function KpiCard({ title, value, subtitle, trend, highlight, warning, readonly }) {
  return (
    <div
      className={`rounded-xl border p-6 ${
        highlight
          ? "bg-blue-50 border-blue-200"
          : warning
          ? "bg-red-50 border-red-200"
          : readonly
          ? "bg-gray-50 border-gray-200"
          : "bg-white border-gray-200"
      }`}
    >
      <p className="text-sm text-gray-600 font-medium">{title}</p>
      <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
      {subtitle && <p className="text-sm text-gray-600 mt-1">{subtitle}</p>}
      {trend && <p className="text-sm text-green-600 font-semibold mt-2">{trend}</p>}
    </div>
  );
}

function PaymentTable({ limit, editable = true, readonly = false }) {
  return (
    <table className="w-full">
      <thead className="border-b">
        <tr>
          <th className="text-left py-2 font-semibold text-gray-700">Vendor</th>
          <th className="text-left py-2 font-semibold text-gray-700">Amount</th>
          <th className="text-left py-2 font-semibold text-gray-700">Status</th>
          {!readonly && <th className="text-left py-2 font-semibold text-gray-700">Action</th>}
        </tr>
      </thead>
      <tbody>
        {[1, 2, 3, 4, 5].slice(0, limit).map((i) => (
          <tr key={i} className="border-b hover:bg-gray-50">
            <td className="py-3">
              <div>
                <p className="font-semibold text-gray-900">Vendor {i}</p>
                <p className="text-sm text-gray-500">TXN-00000{i}</p>
              </div>
            </td>
            <td className="py-3 font-mono">${(i * 10000).toLocaleString()}</td>
            <td className="py-3">
              <span className="px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full">
                ✓ Approved
              </span>
            </td>
            {!readonly && (
              <td className="py-3">
                <button className="text-blue-600 text-sm font-medium hover:underline">
                  View
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ApprovalList({ limit }) {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4, 5].slice(0, limit).map((i) => (
        <div
          key={i}
          className="p-3 border border-gray-200 rounded-lg hover:shadow-md cursor-pointer transition"
        >
          <div className="flex justify-between items-start">
            <div>
              <p className="font-semibold text-gray-900">Vendor {i}</p>
              <p className="text-sm text-gray-600">${(i * 25000).toLocaleString()}</p>
            </div>
            <span className="text-xs px-2 py-1 bg-yellow-100 text-yellow-700 rounded">
              ⏳ Pending
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ApprovalQueue({ userLimit }) {
  return (
    <div className="space-y-3">
      {[
        { name: "Supplier ABC", amount: 25000, risk: "Low", time: "30 min ago" },
        { name: "Global Vendors", amount: 50000, risk: "Medium", time: "2h ago" },
        { name: "Tech Solutions", amount: 15000, risk: "Low", time: "45 min ago" }
      ].map((item, idx) => (
        <div key={idx} className="p-4 border border-gray-200 rounded-lg hover:shadow-md cursor-pointer">
          <div className="flex justify-between items-start mb-2">
            <div>
              <p className="font-semibold text-gray-900">{item.name}</p>
              <p className="text-sm text-gray-600">${item.amount.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className={`text-sm font-semibold ${item.risk === "Low" ? "text-green-600" : "text-amber-600"}`}>
                {item.risk} Risk
              </p>
              <p className="text-xs text-gray-500">{item.time}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button className="flex-1 px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700">
              ✓ Approve
            </button>
            <button className="flex-1 px-3 py-1 border border-red-300 text-red-600 text-sm rounded hover:bg-red-50">
              ✗ Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function VendorQuickList() {
  return (
    <div className="space-y-2">
      {["Supplier ABC", "Global Vendors", "Tech Solutions"].map((vendor, idx) => (
        <button key={idx} className="w-full text-left px-3 py-2 hover:bg-gray-100 rounded text-sm">
          {vendor}
        </button>
      ))}
      <button className="w-full text-left px-3 py-2 text-blue-600 text-sm font-semibold hover:bg-blue-50 rounded">
        + Add Vendor
      </button>
    </div>
  );
}

// ============= Main App Component =============

export function MultiTenantApp() {
  const [currentUser, setCurrentUser] = useState(MOCK_USERS.admin);
  const [currentPage, setCurrentPage] = useState("dashboard");

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header with Company & User Info */}
      <div className="bg-white border-b border-gray-200 px-4 py-2 text-sm text-gray-600">
        <div className="max-w-7xl mx-auto">
          Company: <strong>{currentUser.company}</strong> | Role: <strong>{currentUser.role.replace(/_/g, " ")}</strong>
        </div>
      </div>

      {/* Navigation */}
      <Navigation user={currentUser} currentPage={currentPage} setCurrentPage={setCurrentPage} />

      {/* Demo User Switcher */}
      <div className="bg-amber-50 border-b border-amber-200">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <p className="text-sm text-amber-900 font-medium mb-2">🔄 Switch User (Demo):</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(MOCK_USERS).map(([key, user]) => (
              <button
                key={key}
                onClick={() => setCurrentUser(user)}
                className={`px-4 py-1 rounded-full text-sm font-medium transition ${
                  currentUser.user_id === user.user_id
                    ? "bg-blue-600 text-white"
                    : "bg-white border border-amber-300 text-amber-900 hover:bg-amber-100"
                }`}
              >
                {user.full_name} ({user.role.replace(/_/g, " ")})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Page Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentPage === "dashboard" && <RoleBasedDashboard user={currentUser} />}
        {currentPage === "create" && <div className="bg-white p-6 rounded-lg">Create Payment Form (Role-based fields)</div>}
        {currentPage === "approvals" && <div className="bg-white p-6 rounded-lg">Approval Queue</div>}
        {currentPage === "reports" && <div className="bg-white p-6 rounded-lg">Reports & Analytics</div>}
      </main>
    </div>
  );
}

export default MultiTenantApp;
