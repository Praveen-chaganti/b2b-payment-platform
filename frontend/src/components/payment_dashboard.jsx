/**
 * B2B Payment Platform - Main Dashboard & Components
 * Modern, professional UI for finance teams
 * Built with React + Tailwind CSS
 */

import React, { useState, useEffect } from 'react';
import { 
  ArrowUpRight, 
  ArrowDownLeft, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Filter,
  Plus,
  TrendingUp,
  Users,
  Lock,
  Zap
} from 'lucide-react';

// ============= Color & Theme Configuration =============
const COLORS = {
  primary: '#1e3a8a',      // Deep blue
  secondary: '#0f172a',    // Dark slate
  accent: '#06b6d4',       // Cyan
  success: '#10b981',      // Green
  warning: '#f59e0b',      // Amber
  danger: '#ef4444',       // Red
  neutral: '#64748b',      // Slate
  lightBg: '#f8fafc',      // Light background
  darkBg: '#0f172a'        // Dark background
};

// ============= Main Dashboard Component =============
export function PaymentDashboard() {
  const [payments, setPayments] = useState([
    {
      id: 'TXN-202402280001',
      vendor: 'Supplier ABC Corp',
      amount: 25000,
      status: 'approved',
      dueDate: '2024-02-28',
      createdAt: '2024-02-28T10:30:00Z',
      paymentType: 'ACH',
      approvalStage: 'pending_director'
    },
    {
      id: 'TXN-202402280002',
      vendor: 'Global Vendors Ltd',
      amount: 50000,
      status: 'processing',
      dueDate: '2024-02-29',
      createdAt: '2024-02-28T09:15:00Z',
      paymentType: 'Wire',
      approvalStage: 'approved'
    },
    {
      id: 'TXN-202402280003',
      vendor: 'Tech Solutions Inc',
      amount: 15750,
      status: 'pending',
      dueDate: '2024-03-01',
      createdAt: '2024-02-28T08:45:00Z',
      paymentType: 'ACH',
      approvalStage: 'awaiting_approval'
    },
    {
      id: 'TXN-202402270001',
      vendor: 'European Partner GmbH',
      amount: 87500,
      status: 'settled',
      dueDate: '2024-02-27',
      createdAt: '2024-02-27T16:20:00Z',
      paymentType: 'SWIFT',
      approvalStage: 'completed'
    }
  ]);

  const [metrics, setMetrics] = useState({
    totalProcessed: 287500,
    pendingApproval: 40750,
    failedPayments: 0,
    complianceScore: 98
  });

  const getStatusColor = (status) => {
    const statusMap = {
      'pending': { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700', dot: 'bg-yellow-400' },
      'approved': { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', dot: 'bg-blue-400' },
      'processing': { bg: 'bg-cyan-50', border: 'border-cyan-200', text: 'text-cyan-700', dot: 'bg-cyan-400' },
      'settled': { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', dot: 'bg-green-400' },
      'failed': { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', dot: 'bg-red-400' }
    };
    return statusMap[status] || statusMap['pending'];
  };

  const getPaymentTypeColor = (type) => {
    const typeMap = {
      'ACH': 'bg-blue-100 text-blue-700',
      'Wire': 'bg-purple-100 text-purple-700',
      'RTP': 'bg-green-100 text-green-700',
      'SWIFT': 'bg-amber-100 text-amber-700'
    };
    return typeMap[type] || 'bg-gray-100 text-gray-700';
  };

  return (
    <div style={{ backgroundColor: COLORS.lightBg }} className="min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 style={{ color: COLORS.primary }} className="text-3xl font-bold">
                Payment Dashboard
              </h1>
              <p className="text-gray-600 mt-1">Manage and track B2B payments</p>
            </div>
            <button
              style={{ backgroundColor: COLORS.primary }}
              className="text-white px-6 py-2 rounded-lg font-medium hover:opacity-90 transition flex items-center gap-2"
            >
              <Plus size={20} /> New Payment
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <MetricCard
            title="Total Processed"
            value="$287,500"
            subtext="This month"
            icon={<TrendingUp size={24} />}
            trend="+12.5%"
            color="text-green-600"
          />
          <MetricCard
            title="Pending Approval"
            value="$40,750"
            subtext="3 payments"
            icon={<Clock size={24} />}
            trend="Review needed"
            color="text-yellow-600"
          />
          <MetricCard
            title="Compliance Score"
            value="98%"
            subtext="All checks passed"
            icon={<CheckCircle2 size={24} />}
            trend="Excellent"
            color="text-green-600"
          />
          <MetricCard
            title="Failed Payments"
            value="0"
            subtext="This month"
            icon={<AlertCircle size={24} />}
            trend="No issues"
            color="text-green-600"
          />
        </div>

        {/* Active Payments Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold" style={{ color: COLORS.primary }}>
                Recent Payments
              </h2>
              <button className="p-2 hover:bg-gray-100 rounded-lg transition">
                <Filter size={20} className="text-gray-600" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Vendor</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Amount</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Type</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Status</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Approval</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Action</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => {
                  const statusInfo = getStatusColor(payment.status);
                  return (
                    <tr key={payment.id} className="border-b border-gray-200 hover:bg-gray-50 transition">
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-gray-900">{payment.vendor}</p>
                          <p className="text-sm text-gray-500">{payment.id}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono font-semibold text-gray-900">
                        ${payment.amount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${getPaymentTypeColor(payment.paymentType)}`}>
                          {payment.paymentType}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${statusInfo.dot}`}></div>
                          <span className={`text-sm font-medium ${statusInfo.text}`}>
                            {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <ApprovalBadge status={payment.approvalStage} />
                      </td>
                      <td className="px-6 py-4">
                        <button 
                          style={{ color: COLORS.accent }}
                          className="text-sm font-medium hover:underline"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Compliance Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
          <ComplianceCard
            title="AML Screening"
            status="Passed"
            items={['✓ OFAC cleared', '✓ Sanctions list verified', '✓ Risk score: 15/100']}
            color="green"
          />
          <ComplianceCard
            title="KYC Verification"
            status="Verified"
            items={['✓ Identity confirmed', '✓ Address validated', '✓ Level: Standard']}
            color="green"
          />
          <ComplianceCard
            title="Network Rules"
            status="Compliant"
            items={['✓ ACH format valid', '✓ Wire limits checked', '✓ Velocity OK']}
            color="green"
          />
        </div>
      </main>
    </div>
  );
}

// ============= Reusable Components =============

function MetricCard({ title, value, subtext, icon, trend, color }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-3xl font-bold text-gray-900">{value}</p>
          <p className="text-sm text-gray-500 mt-1">{subtext}</p>
        </div>
        <div className={`p-3 rounded-lg ${color} bg-opacity-10`}>
          <div className={color}>{icon}</div>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-200">
        <p className={`text-sm font-medium ${color}`}>{trend}</p>
      </div>
    </div>
  );
}

function ApprovalBadge({ status }) {
  const statusMap = {
    'awaiting_approval': { text: 'Awaiting Manager', bg: 'bg-yellow-50', color: 'text-yellow-700' },
    'pending_director': { text: 'Awaiting Director', bg: 'bg-blue-50', color: 'text-blue-700' },
    'approved': { text: 'Approved', bg: 'bg-green-50', color: 'text-green-700' },
    'completed': { text: 'Completed', bg: 'bg-gray-50', color: 'text-gray-700' }
  };
  
  const info = statusMap[status] || statusMap['awaiting_approval'];
  
  return (
    <span className={`px-3 py-1 rounded-lg text-sm font-medium ${info.bg} ${info.color}`}>
      {info.text}
    </span>
  );
}

function ComplianceCard({ title, status, items, color }) {
  const colorMap = {
    green: 'text-green-700 bg-green-50',
    amber: 'text-amber-700 bg-amber-50',
    red: 'text-red-700 bg-red-50'
  };
  
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">{title}</h3>
        <Lock size={20} className="text-gray-400" />
      </div>
      
      <div className={`inline-block px-3 py-1 rounded-full text-sm font-medium mb-4 ${colorMap[color]}`}>
        {status}
      </div>
      
      <ul className="space-y-2">
        {items.map((item, idx) => (
          <li key={idx} className="text-sm text-gray-700">{item}</li>
        ))}
      </ul>
    </div>
  );
}

export default PaymentDashboard;
