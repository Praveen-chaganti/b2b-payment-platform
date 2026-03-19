/**
 * B2B Payment Platform - Approval Dashboard
 * For managers and directors to review and approve/reject payments
 */

import React, { useState } from 'react';
import {
  Check,
  X,
  Eye,
  Clock,
  AlertCircle,
  TrendingUp,
  Shield,
  UserCheck,
  MessageSquare,
  MoreVertical
} from 'lucide-react';

const COLORS = {
  primary: '#1e3a8a',
  accent: '#06b6d4',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
  lightBg: '#f8fafc'
};

export function ApprovalDashboard() {
  const [pendingApprovals, setPendingApprovals] = useState([
    {
      id: 'APR-20240228-001',
      transactionId: 'TXN-202402280001',
      vendor: 'Supplier ABC Corp',
      amount: 25000,
      submittedBy: 'John Doe',
      submittedAt: '2024-02-28T10:30:00Z',
      requiredApprovals: 1,
      currentLevel: 'manager',
      riskScore: 15,
      riskLevel: 'low',
      complianceStatus: 'passed',
      purpose: 'Invoice #INV-2024-001 payment',
      invoiceTotal: 25000,
      daysOverdue: 0
    },
    {
      id: 'APR-20240228-002',
      transactionId: 'TXN-202402280003',
      vendor: 'Tech Solutions Inc',
      amount: 50000,
      submittedBy: 'Jane Smith',
      submittedAt: '2024-02-28T09:45:00Z',
      requiredApprovals: 2,
      currentLevel: 'director',
      riskScore: 32,
      riskLevel: 'medium',
      complianceStatus: 'flagged',
      purpose: 'Quarterly contract payment',
      invoiceTotal: 50000,
      daysOverdue: 5,
      flags: ['New vendor', 'Amount increase from last payment']
    },
    {
      id: 'APR-20240228-003',
      transactionId: 'TXN-202402280004',
      vendor: 'Global Partners Ltd',
      amount: 150000,
      submittedBy: 'Mike Johnson',
      submittedAt: '2024-02-28T08:15:00Z',
      requiredApprovals: 2,
      currentLevel: 'vp',
      riskScore: 45,
      riskLevel: 'medium',
      complianceStatus: 'passed',
      purpose: 'International settlement',
      invoiceTotal: 150000,
      daysOverdue: 2,
      flags: ['International transfer', 'EUR currency']
    }
  ]);

  const [selectedApproval, setSelectedApproval] = useState(null);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [filterLevel, setFilterLevel] = useState('all');
  const [sortBy, setSortBy] = useState('urgency'); // urgency, amount, date

  const getRiskColor = (level) => {
    const colors = {
      low: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', badge: 'bg-green-100' },
      medium: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', badge: 'bg-amber-100' },
      high: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', badge: 'bg-red-100' }
    };
    return colors[level] || colors.low;
  };

  const handleApprove = () => {
    if (selectedApproval) {
      setPendingApprovals(pendingApprovals.filter(a => a.id !== selectedApproval.id));
      setSelectedApproval(null);
      setApprovalNotes('');
      alert(`Approved: ${selectedApproval.transactionId}`);
    }
  };

  const handleReject = () => {
    if (selectedApproval && approvalNotes.trim()) {
      setPendingApprovals(pendingApprovals.filter(a => a.id !== selectedApproval.id));
      setSelectedApproval(null);
      setApprovalNotes('');
      alert(`Rejected: ${selectedApproval.transactionId}\nReason: ${approvalNotes}`);
    }
  };

  const getTimeRemaining = (submittedAt) => {
    const submitted = new Date(submittedAt);
    const now = new Date();
    const diff = now - submitted;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) return `${hours}h ${minutes}m ago`;
    return `${minutes}m ago`;
  };

  const filteredApprovals = filterLevel === 'all' 
    ? pendingApprovals 
    : pendingApprovals.filter(a => a.currentLevel === filterLevel);

  const sortedApprovals = [...filteredApprovals].sort((a, b) => {
    if (sortBy === 'urgency') {
      return b.daysOverdue - a.daysOverdue;
    } else if (sortBy === 'amount') {
      return b.amount - a.amount;
    } else {
      return new Date(b.submittedAt) - new Date(a.submittedAt);
    }
  });

  return (
    <div style={{ backgroundColor: COLORS.lightBg }} className="min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 style={{ color: COLORS.primary }} className="text-3xl font-bold">
                Approval Queue
              </h1>
              <p className="text-gray-600 mt-1">{sortedApprovals.length} pending approvals</p>
            </div>
            <div style={{ backgroundColor: COLORS.warning }} className="px-4 py-2 rounded-lg text-white font-semibold">
              Action Required: {sortedApprovals.filter(a => a.daysOverdue > 0).length}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Approvals List */}
          <div className="lg:col-span-2 space-y-4">
            {/* Filters */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex gap-4">
              <div>
                <label className="text-sm text-gray-600 font-medium block mb-2">Approval Level</label>
                <select
                  value={filterLevel}
                  onChange={(e) => setFilterLevel(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none"
                >
                  <option value="all">All Levels</option>
                  <option value="manager">Manager</option>
                  <option value="director">Director</option>
                  <option value="vp">VP</option>
                </select>
              </div>

              <div>
                <label className="text-sm text-gray-600 font-medium block mb-2">Sort By</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none"
                >
                  <option value="urgency">Most Urgent</option>
                  <option value="amount">Highest Amount</option>
                  <option value="date">Newest First</option>
                </select>
              </div>
            </div>

            {/* Approval Cards */}
            {sortedApprovals.map((approval) => {
              const riskColors = getRiskColor(approval.riskLevel);
              const isSelected = selectedApproval?.id === approval.id;

              return (
                <div
                  key={approval.id}
                  onClick={() => setSelectedApproval(approval)}
                  className={`bg-white rounded-xl shadow-sm border-2 cursor-pointer transition transform hover:shadow-md ${
                    isSelected 
                      ? `border-${COLORS.accent} shadow-lg` 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  style={{
                    borderColor: isSelected ? COLORS.accent : 'inherit'
                  }}
                >
                  <div className="p-6">
                    {/* Header */}
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">{approval.vendor}</h3>
                        <p className="text-sm text-gray-600 mt-1">{approval.transactionId}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-bold text-gray-900">
                          ${approval.amount.toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-600 mt-1">
                          Requested by {approval.submittedBy}
                        </p>
                      </div>
                    </div>

                    {/* Key Info Row */}
                    <div className="grid grid-cols-4 gap-4 mb-4 pb-4 border-b border-gray-200">
                      <div>
                        <p className="text-xs text-gray-600 font-semibold uppercase">Risk Score</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className={`w-2 h-2 rounded-full ${riskColors.badge}`}></div>
                          <p className={`font-bold ${riskColors.text}`}>{approval.riskScore}/100</p>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-gray-600 font-semibold uppercase">Approval Level</p>
                        <p className="font-bold text-gray-900 mt-1 capitalize">{approval.currentLevel}</p>
                      </div>

                      <div>
                        <p className="text-xs text-gray-600 font-semibold uppercase">Submitted</p>
                        <p className="font-bold text-gray-900 mt-1">{getTimeRemaining(approval.submittedAt)}</p>
                      </div>

                      <div>
                        <p className="text-xs text-gray-600 font-semibold uppercase">Status</p>
                        <div className="flex items-center gap-1 mt-1">
                          <div className={`w-2 h-2 rounded-full ${approval.daysOverdue > 0 ? 'bg-red-500' : 'bg-yellow-500'}`}></div>
                          <p className={`font-bold ${approval.daysOverdue > 0 ? 'text-red-600' : 'text-yellow-600'}`}>
                            {approval.daysOverdue > 0 ? `${approval.daysOverdue}d overdue` : 'Pending'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Purpose & Compliance */}
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm text-gray-600 font-medium mb-1">Purpose</p>
                        <p className="text-gray-900">{approval.purpose}</p>
                      </div>

                      <div className="flex gap-4">
                        <div>
                          <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Compliance</p>
                          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                            approval.complianceStatus === 'passed' 
                              ? 'bg-green-100 text-green-700' 
                              : 'bg-yellow-100 text-yellow-700'
                          }`}>
                            {approval.complianceStatus === 'passed' ? '✓ Passed' : '⚠ Flagged'}
                          </span>
                        </div>
                        {approval.flags && approval.flags.length > 0 && (
                          <div>
                            <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Flags</p>
                            <div className="flex gap-2">
                              {approval.flags.map((flag, idx) => (
                                <span key={idx} className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded">
                                  {flag}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Details & Action Panel */}
          {selectedApproval ? (
            <div className="lg:col-span-1">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-20">
                <h2 className="text-xl font-bold text-gray-900 mb-6">Review Details</h2>

                {/* Compliance Details */}
                <div className="mb-6 pb-6 border-b border-gray-200">
                  <h3 style={{ color: COLORS.primary }} className="font-semibold mb-3 flex items-center gap-2">
                    <Shield size={18} /> Compliance Check
                  </h3>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-start gap-2">
                      <Check size={16} className="text-green-600 mt-0.5 flex-shrink-0" />
                      <span className="text-gray-700">KYC verification passed</span>
                    </li>
                    <li className="flex items-start gap-2">
                      {selectedApproval.complianceStatus === 'passed' ? (
                        <Check size={16} className="text-green-600 mt-0.5 flex-shrink-0" />
                      ) : (
                        <AlertCircle size={16} className="text-amber-600 mt-0.5 flex-shrink-0" />
                      )}
                      <span className="text-gray-700">
                        AML/Sanctions: {selectedApproval.complianceStatus === 'passed' ? 'Cleared' : 'Review needed'}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check size={16} className="text-green-600 mt-0.5 flex-shrink-0" />
                      <span className="text-gray-700">Account limits: OK</span>
                    </li>
                  </ul>
                </div>

                {/* Decision Notes */}
                <div className="mb-6">
                  <h3 style={{ color: COLORS.primary }} className="font-semibold mb-3 flex items-center gap-2">
                    <MessageSquare size={18} /> Decision Notes
                  </h3>
                  <textarea
                    value={approvalNotes}
                    onChange={(e) => setApprovalNotes(e.target.value)}
                    placeholder="Add notes before approving or rejecting..."
                    maxLength="500"
                    rows="4"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2"
                    style={{ focusRingColor: COLORS.accent }}
                  />
                  <p className="text-xs text-gray-500 mt-2">{approvalNotes.length}/500</p>
                </div>

                {/* Action Buttons */}
                <div className="space-y-3">
                  <button
                    onClick={handleApprove}
                    style={{ backgroundColor: COLORS.success }}
                    className="w-full py-3 rounded-lg font-semibold text-white hover:opacity-90 transition flex items-center justify-center gap-2"
                  >
                    <Check size={20} /> Approve Payment
                  </button>

                  <button
                    onClick={handleReject}
                    disabled={!approvalNotes.trim()}
                    style={{ 
                      backgroundColor: COLORS.danger,
                      opacity: approvalNotes.trim() ? 1 : 0.5
                    }}
                    className="w-full py-3 rounded-lg font-semibold text-white hover:opacity-90 transition flex items-center justify-center gap-2 disabled:cursor-not-allowed"
                  >
                    <X size={20} /> Reject & Return
                  </button>

                  <button
                    className="w-full py-3 rounded-lg font-semibold text-gray-700 border border-gray-300 hover:bg-gray-50 transition"
                    onClick={() => setSelectedApproval(null)}
                  >
                    Cancel
                  </button>
                </div>

                {/* Info Banner */}
                {selectedApproval.daysOverdue > 0 && (
                  <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-sm font-semibold text-red-700">
                      ⚠️ This payment is {selectedApproval.daysOverdue} days overdue. Quick action recommended.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="lg:col-span-1">
              <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl shadow-sm border-2 border-dashed border-blue-200 p-8 text-center sticky top-20">
                <Eye size={48} className="mx-auto text-blue-400 mb-4" />
                <h3 className="text-lg font-bold text-gray-900 mb-2">Select an approval</h3>
                <p className="text-gray-600">
                  Click on a payment request to review and approve or reject it.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default ApprovalDashboard;
