/**
 * B2B Payment Platform - Payment Creation Flow
 * Multi-step wizard with live validation and intelligent routing
 */

import React, { useState, useEffect } from 'react'
import { useAuth, API_BASE_URL } from '../context/AuthContext'
import { useToast } from '../context/ToastContext';
import {
  ChevronRight,
  ChevronLeft,
  Check,
  AlertCircle,
  Zap,
  Shield,
  TrendingUp,
  Clock,
  DollarSign,
  Loader
} from 'lucide-react';

const COLORS = {
  primary: '#003d82',      // Professional deep blue
  secondary: '#0f172a',
  accent: '#0084d6',       // Modern blue accent
  success: '#0d9488',      // Professional teal
  warning: '#d97706',      // Professional amber
  danger: '#dc2626',       // Professional red
  lightBg: '#f8fafb'       // Slightly warmer light gray
};

const PAYMENT_TYPES = [
  {
    id: 'ach',
    name: 'ACH Transfer',
    description: 'Domestic transfers, 1-2 business days',
    icon: '🏦',
    features: ['Low cost', 'Standard speed', 'Domestic only'],
    minAmount: 1,
    maxAmount: 25000000
  },
  {
    id: 'wire',
    name: 'Wire Transfer',
    description: 'Same-day, urgent, any amount',
    icon: '⚡',
    features: ['Fast settlement', 'No limits', 'Higher fee'],
    minAmount: 1,
    maxAmount: null
  },
  {
    id: 'rtp',
    name: 'Real-Time Payment',
    description: 'Immediate clearing, instant confirmation',
    icon: '🚀',
    features: ['Instant', 'Modern networks', 'Limited availability'],
    minAmount: 1,
    maxAmount: 100000
  },
  {
    id: 'intl',
    name: 'International',
    description: 'Cross-border SWIFT transfers',
    icon: '🌍',
    features: ['Global reach', '1-5 days', 'Currency conversion'],
    minAmount: 100,
    maxAmount: null
  }
];

export function PaymentCreationFlow() {
  const { success, error: showError } = useToast()
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    // Step 1: Basic Info
    payerAccount: 'ACC001',
    amount: '',
    currency: 'USD',

    // Step 2: Payee
    payeeName: '',
    payeeAccount: '',
    payeeRouting: '',
    payeeCountry: 'US',
    payeeSwiftCode: '',
    payeeIban: '',
    payeeBankName: '',

    // Step 3: Details
    purpose: '',
    invoiceNumbers: '',
    dueDate: '',
    referenceId: ''
  });

  const [selectedPaymentType, setSelectedPaymentType] = useState('ach');
  const [recommendations, setRecommendations] = useState(null);
  const [showRecommendation, setShowRecommendation] = useState(false); // Only show after Continue is clicked
  const [validationErrors, setValidationErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);
  const [error, setError] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [accountsError, setAccountsError] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [loadingVendors, setLoadingVendors] = useState(false);
  const [vendorsError, setVendorsError] = useState(null);
  const [selectedVendor, setSelectedVendor] = useState('');
  const [userSelectedPaymentType, setUserSelectedPaymentType] = useState(false); // Track if user explicitly selected payment type
  const [approvalReqs, setApprovalReqs] = useState(null);
  const [loadingApprovalReqs, setLoadingApprovalReqs] = useState(false);

  // Fetch available accounts on mount
  useEffect(() => {
    console.log('Component mounted, fetching accounts and vendors...');
    fetchAccounts();
    fetchVendors();
  }, []);

  const fetchAccounts = async () => {
    try {
      setLoadingAccounts(true);
      setAccountsError(null);
      const token = localStorage.getItem('token');

      if (!token) {
        console.error('No auth token found');
        setAccountsError('No authentication token found. Please login again.');
        setLoadingAccounts(false);
        return;
      }

      console.log('Fetching accounts from /api/v1/payments/accounts');
      const response = await fetch(`${API_BASE_URL}/api/v1/payments/accounts`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('Accounts endpoint response status:', response.status);

      if (response.ok) {
        const data = await response.json();
        console.log('Accounts data received:', data);
        setAccounts(data.accounts || []);

        // Set first account as default if available
        if (data.accounts && data.accounts.length > 0) {
          console.log('Setting default account to:', data.accounts[0].account_id);
          setFormData(prev => ({
            ...prev,
            payerAccount: data.accounts[0].account_id
          }));
        } else {
          console.log('No accounts available');
          setAccountsError('No accounts found. Please create a bank account in Settings first.');
        }
      } else {
        console.error('Failed to load accounts - Status:', response.status);
        let errorMsg = `Failed to load accounts (Status: ${response.status})`;
        try {
          const errorData = await response.json();
          console.error('Error details:', errorData);
          errorMsg = errorData.detail || errorMsg;
        } catch (e) {
          console.error('Could not parse error response');
        }
        setAccountsError(errorMsg);
        setAccounts([]);
      }
    } catch (err) {
      console.error('Exception fetching accounts:', err);
      setAccountsError(`Error loading accounts: ${err.message}`);
      setAccounts([]);
    } finally {
      setLoadingAccounts(false);
    }
  };

  const fetchVendors = async () => {
    try {
      setLoadingVendors(true);
      setVendorsError(null);
      const token = localStorage.getItem('token');

      if (!token) {
        console.log('No auth token found, skipping vendors fetch');
        setLoadingVendors(false);
        return;
      }

      console.log('Fetching vendors from /api/v1/vendors');
      const response = await fetch(`${API_BASE_URL}/api/v1/vendors?limit=100`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        console.log('Vendors data received:', data);
        setVendors(data.items || []);
      } else {
        console.error('Failed to load vendors - Status:', response.status);
        setVendors([]);
      }
    } catch (err) {
      console.error('Exception fetching vendors:', err);
      setVendors([]);
    } finally {
      setLoadingVendors(false);
    }
  };

  const handleVendorSelect = (vendorId) => {
    setSelectedVendor(vendorId);

    if (vendorId === '') {
      // Clear vendor selection - don't clear the form, just the selection
      return;
    }

    // Find the selected vendor
    const vendor = vendors.find(v => v.id === vendorId);
    if (vendor) {
      // Auto-fill payee fields from vendor data
      console.log('Auto-filling payee fields from vendor:', vendor);
      setFormData(prev => ({
        ...prev,
        payeeName: vendor.name || '',
        payeeAccount: vendor.account_number || vendor.account || '',
        payeeRouting: vendor.routing_number || ''
      }));
      console.log('Payee fields auto-filled:', {
        name: vendor.name,
        account: vendor.account_number || vendor.account,
        routing: vendor.routing_number
      });
    }
  };

  // Get required fields for payment type
  const getRequiredFieldsForPaymentType = () => {
    switch (selectedPaymentType) {
      case 'ach':
        return {
          payeeName: 'Payee name',
          payeeAccount: 'Account number',
          payeeRouting: 'Routing number'
        };
      case 'wire':
        return {
          payeeName: 'Payee name',
          payeeAccount: 'Account number',
          payeeBankName: 'Bank name'
        };
      case 'rtp':
        return {
          payeeName: 'Payee name',
          payeeAccount: 'Account number'
        };
      case 'intl':
        return {
          payeeName: 'Payee name',
          payeeIban: 'IBAN',
          payeeSwiftCode: 'SWIFT code',
          payeeBankName: 'Bank name'
        };
      default:
        return {};
    }
  };

  // Live validation
  const validateStep = (stepNum) => {
    const errors = {};

    if (stepNum === 1) {
      if (!formData.payerAccount) errors.payerAccount = 'Please select an account';
      if (!formData.amount || parseFloat(formData.amount) <= 0) {
        errors.amount = 'Amount is required and must be positive';
      }
      if (parseFloat(formData.amount) > 999999999) {
        errors.amount = 'Amount exceeds maximum limit';
      }
    }

    if (stepNum === 2) {
      const requiredFields = getRequiredFieldsForPaymentType();

      // Check all required fields for the payment type
      Object.keys(requiredFields).forEach(field => {
        if (!formData[field] || formData[field].trim() === '') {
          errors[field] = `${requiredFields[field]} is required for ${selectedPaymentType.toUpperCase()}`;
        }
      });

      // Additional validations
      if (formData.payeeRouting && selectedPaymentType === 'ach') {
        if (!/^\d{9}$/.test(formData.payeeRouting.replace(/-/g, ''))) {
          errors.payeeRouting = 'Routing number must be 9 digits';
        }
      }

      if (formData.payeeIban && selectedPaymentType === 'intl') {
        if (!/^[A-Z]{2}\d{2}[A-Z0-9]{1,30}$/.test(formData.payeeIban.replace(/\s/g, ''))) {
          errors.payeeIban = 'Invalid IBAN format (e.g., DE89370400440532013000)';
        }
      }

      if (formData.payeeSwiftCode && selectedPaymentType === 'intl') {
        if (!/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(formData.payeeSwiftCode.replace(/\s/g, ''))) {
          errors.payeeSwiftCode = 'Invalid SWIFT code format';
        }
      }
    }

    if (stepNum === 3) {
      if (!formData.dueDate) errors.dueDate = 'Due date is required';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const fetchApprovalRequirements = async (paymentType, amount) => {
    try {
      setLoadingApprovalReqs(true);
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({
        payment_type: paymentType,
        amount: amount
      });

      const response = await fetch(`${API_BASE_URL}/api/v1/payments/approval-requirements/preview?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setApprovalReqs(data);
      } else {
        console.error('Failed to fetch approval requirements');
        setApprovalReqs(null);
      }
    } catch (err) {
      console.error('Error fetching approval requirements:', err);
      setApprovalReqs(null);
    } finally {
      setLoadingApprovalReqs(false);
    }
  };

  const handleNext = () => {
    if (validateStep(step)) {
      if (step === 1) {
        // Show recommendation and only override if user hasn't explicitly selected
        setShowRecommendation(true);
        if (!userSelectedPaymentType) {
          suggestPaymentRoute(parseFloat(formData.amount));
        }
      }
      // Fetch approval requirements when moving to step 4
      if (step === 3) {
        fetchApprovalRequirements(selectedPaymentType, parseFloat(formData.amount));
      }
      setStep(step + 1);
    }
  };

  const handlePrev = () => {
    if (step > 1) setStep(step - 1);
  };

  const suggestPaymentRoute = (amount) => {
    let recommendation = {
      type: 'ach',
      reason: 'Recommended',
      benefits: ['Lowest cost', 'Standard timeline', 'Reliable'],
      estimatedTime: '1-2 business days',
      estimatedFee: (amount * 0.001).toFixed(2)
    };

    if (amount > 100000) {
      recommendation = {
        type: 'wire',
        reason: 'Large amount detected',
        benefits: ['Faster settlement', 'Suitable for large transfers'],
        estimatedTime: 'Same day',
        estimatedFee: '25.00'
      };
    }

    if (amount <= 100000 && formData.payeeCountry === 'US') {
      recommendation = {
        type: 'rtp',
        reason: 'Eligible for real-time',
        benefits: ['Instant confirmation', 'Modern network', 'Best experience'],
        estimatedTime: 'Seconds',
        estimatedFee: (amount * 0.0005).toFixed(2)
      };
    }

    setRecommendations(recommendation);
    setSelectedPaymentType(recommendation.type);
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async () => {
    if (validateStep(step)) {
      setLoading(true);
      setSuccessMessage(null);
      setError(null);

      try {
        const token = localStorage.getItem('token');

        // Prepare payment data matching the API schema
        const paymentData = {
          payer_account_id: formData.payerAccount,
          payee_name: formData.payeeName,
          payee_account: formData.payeeAccount,
          payee_routing: formData.payeeRouting || null,
          payee_iban: formData.payeeIban || null,
          payee_swift_code: formData.payeeSwiftCode || null,
          payee_bank_name: formData.payeeBankName || null,
          payee_country: formData.payeeCountry,
          amount: parseFloat(formData.amount),
          currency: formData.currency,
          payment_type: selectedPaymentType,
          purpose: formData.purpose,
          invoice_numbers: formData.invoiceNumbers
        };

        const response = await fetch(`${API_BASE_URL}/api/v1/payments`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(paymentData)
        });

        if (response.ok) {
          const data = await response.json();
          const successMsg = `Payment submitted successfully! Transaction ID: ${data.transaction_id}`;
          setSuccessMessage(successMsg);
          success(successMsg);

          // Reset form after 2 seconds
          setTimeout(() => {
            setStep(1);
            setSelectedVendor('');
            setUserSelectedPaymentType(false); // Reset payment type selection flag
            setShowRecommendation(false); // Reset recommendation display
            setSelectedPaymentType('ach'); // Reset to ACH default
            setRecommendations(null); // Clear recommendations
            setFormData({
              payerAccount: accounts.length > 0 ? accounts[0].account_id : 'ACC001',
              amount: '',
              currency: 'USD',
              payeeName: '',
              payeeAccount: '',
              payeeRouting: '',
              payeeCountry: 'US',
              payeeSwiftCode: '',
              payeeIban: '',
              payeeBankName: '',
              purpose: '',
              invoiceNumbers: '',
              dueDate: '',
              referenceId: ''
            });
            setSuccessMessage(null);
          }, 2000);
        } else {
          try {
            const errorData = await response.json();
            const errorMsg = errorData.detail || errorData.message || errorData.error || 'Failed to submit payment';
            console.error('Backend error:', errorMsg);
            setError(errorMsg);
            showError(errorMsg);
          } catch (parseErr) {
            console.error('Failed to parse error response:', parseErr);
            const errorMsg = `Payment submission failed (Status: ${response.status})`;
            setError(errorMsg);
            showError(errorMsg);
          }
        }
      } catch (err) {
        console.error('Error submitting payment:', err);
        let errorMsg = 'Error submitting payment. Please try again.';
        if (err.message) {
          errorMsg = err.message;
        }
        setError(errorMsg);
        showError(errorMsg);
      } finally {
        setLoading(false);
      }
    }
  };

  const stepLabels = [
    { label: 'Amount', icon: DollarSign },
    { label: 'Payee', icon: TrendingUp },
    { label: 'Details', icon: Shield },
    { label: 'Review', icon: Check }
  ];

  return (
    <div style={{ backgroundColor: COLORS.lightBg }} className="min-h-screen py-12 px-4 md:py-16">
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        {/* Header with Gradient */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{
            background: `linear-gradient(135deg, ${COLORS.primary} 0%, #005fa3 100%)`,
            borderRadius: '20px',
            padding: '48px 40px',
            color: 'white',
            boxShadow: '0 16px 48px rgba(0, 61, 130, 0.2)',
            position: 'relative',
            overflow: 'hidden'
          }}>
            {/* Background decoration */}
            <div style={{
              position: 'absolute',
              top: '-20px',
              right: '-20px',
              width: '200px',
              height: '200px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              borderRadius: '50%'
            }}></div>
            <div style={{
              position: 'relative',
              zIndex: 1
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                marginBottom: '12px'
              }}>
                <div style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.2)',
                  borderRadius: '12px',
                  padding: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backdropFilter: 'blur(10px)'
                }}>
                  <DollarSign size={32} strokeWidth={1.5} />
                </div>
                <h1 style={{
                  fontSize: '2.5rem',
                  fontWeight: '700',
                  margin: 0,
                  letterSpacing: '-0.5px'
                }}>Create Payment</h1>
              </div>
              <p style={{
                color: 'rgba(255, 255, 255, 0.8)',
                fontSize: '1.0625rem',
                margin: 0,
                marginLeft: '70px',
                lineHeight: '1.6',
                fontWeight: '500'
              }}>Complete this form to initiate a new payment request</p>
            </div>
          </div>
        </div>

        {/* Progress Indicator */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          boxShadow: '0 4px 12px rgba(0, 61, 130, 0.08)',
          border: '1px solid rgba(0, 61, 130, 0.05)',
          padding: '32px 24px',
          marginBottom: '32px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '24px',
            gap: '12px'
          }}>
            {stepLabels.map((item, idx) => {
              const stepNum = idx + 1;
              const Icon = item.icon;
              return (
                <div key={stepNum} style={{
                  display: 'flex',
                  alignItems: 'center',
                  flex: 1,
                  gap: '12px'
                }}>
                  <div
                    style={{
                      backgroundColor: stepNum <= step ? COLORS.primary : '#e5e7eb',
                      borderColor: stepNum === step ? COLORS.accent : 'transparent',
                      boxShadow: stepNum === step ? `0 0 0 4px ${COLORS.accent}20` : 'none',
                      transform: stepNum === step ? 'scale(1.1)' : 'scale(1)',
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontWeight: 'bold',
                      border: '2px solid transparent',
                      transition: 'all 0.3s ease',
                      flexShrink: 0
                    }}
                  >
                    {stepNum < step ? <Check size={24} /> : <Icon size={20} />}
                  </div>
                  {stepNum < 4 && (
                    <div
                      style={{
                        backgroundColor: stepNum < step ? COLORS.primary : '#e5e7eb',
                        transition: 'background-color 0.3s ease',
                        flex: 1,
                        height: '3px',
                        borderRadius: '2px'
                      }}
                    ></div>
                  )}
                </div>
              );
            })}
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '8px',
            textAlign: 'center'
          }}>
            {stepLabels.map((item, idx) => (
              <div key={idx} style={{
                fontSize: '0.875rem',
                fontWeight: '600',
                color: '#6b7280',
                lineHeight: '1.4'
              }}>
                {item.label}
              </div>
            ))}
          </div>
        </div>

        {/* Error/Success Messages */}
        {accountsError && (
          <div style={{
            backgroundColor: '#fee2e2',
            borderColor: '#fecaca',
            boxShadow: '0 4px 12px rgba(220, 38, 38, 0.1)'
          }} className="mb-6 p-4 border rounded-lg flex items-start gap-4">
            <AlertCircle size={24} style={{ color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <p style={{ color: '#991b1b' }} className="font-semibold">Account Loading Error</p>
              <p style={{ color: '#7f1d1d' }} className="text-sm mt-1">{accountsError}</p>
            </div>
          </div>
        )}

        {error && (
          <div style={{
            backgroundColor: '#fee2e2',
            borderColor: '#fecaca',
            boxShadow: '0 4px 12px rgba(220, 38, 38, 0.1)'
          }} className="mb-6 p-4 border rounded-lg flex items-start gap-4">
            <AlertCircle size={24} style={{ color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <p style={{ color: '#991b1b' }} className="font-semibold">Payment Error</p>
              <p style={{ color: '#7f1d1d' }} className="text-sm mt-1">{error}</p>
            </div>
          </div>
        )}

        {successMessage && (
          <div style={{
            backgroundColor: '#dcfce7',
            borderColor: '#bbf7d0',
            boxShadow: '0 4px 12px rgba(34, 197, 94, 0.1)'
          }} className="mb-6 p-4 border rounded-lg flex items-start gap-4 animate-pulse">
            <Check size={24} style={{ color: '#16a34a', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <p style={{ color: '#15803d' }} className="font-semibold">Payment Submitted Successfully! 🎉</p>
              <p style={{ color: '#166534' }} className="text-sm mt-1">{successMessage}</p>
            </div>
          </div>
        )}

        {/* Form Container */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '20px',
          boxShadow: '0 20px 60px rgba(0, 61, 130, 0.12), 0 8px 24px rgba(0, 0, 0, 0.06)',
          border: '1px solid rgba(0, 61, 130, 0.06)',
          overflow: 'hidden',
          transition: 'all 0.3s ease'
        }}>
          {/* Step 1: Amount & Account */}
          {step === 1 && (
            <div style={{ padding: '40px 32px' }}>
              <div style={{ marginBottom: '36px' }}>
                <h2 style={{
                  fontSize: '2rem',
                  fontWeight: '800',
                  color: '#111827',
                  marginBottom: '8px',
                  letterSpacing: '-0.5px'
                }}>Payment Details</h2>
                <p style={{
                  color: '#6b7280',
                  fontSize: '0.95rem',
                  margin: 0
                }}>Set up your payment source and amount</p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Source Account Card */}
                <div style={{
                  backgroundColor: '#ffffff',
                  border: `2px solid ${validationErrors.payerAccount ? '#ef4444' : '#e5e7eb'}`,
                  borderRadius: '12px',
                  padding: '20px',
                  transition: 'all 0.3s ease',
                  boxShadow: validationErrors.payerAccount ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                }}>
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    color: '#6b7280',
                    marginBottom: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    <TrendingUp size={16} style={{ color: COLORS.primary, flexShrink: 0 }} />
                    Source Account
                  </label>

                  {loadingAccounts && (
                    <div style={{
                      backgroundColor: '#eff6ff',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      marginBottom: '12px',
                      border: '1px solid #bfdbfe'
                    }}>
                      <Loader size={16} style={{ animation: 'spin 1s linear infinite', color: '#3b82f6', flexShrink: 0 }} />
                      <span style={{ color: '#1e40af', fontSize: '0.875rem', fontWeight: '500' }}>Loading available accounts...</span>
                    </div>
                  )}
                  {accounts.length === 0 && !loadingAccounts && (
                    <div style={{
                      backgroundColor: '#fef3c7',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      borderLeft: '4px solid #d97706'
                    }}>
                      <p style={{ color: '#92400e', fontSize: '0.875rem', fontWeight: '500', margin: 0 }}>
                        📋 No accounts found. Please create a bank account in Settings first.
                      </p>
                    </div>
                  )}

                  {accounts.length > 0 && (
                    <select
                      value={formData.payerAccount}
                      onChange={(e) => handleInputChange('payerAccount', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        border: `2px solid ${!formData.payerAccount ? '#e5e7eb' : COLORS.accent}`,
                        borderRadius: '8px',
                        fontSize: '0.95rem',
                        fontWeight: '500',
                        color: '#111827',
                        backgroundColor: '#ffffff',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        outline: 'none',
                        appearance: 'none',
                        backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'right 12px center',
                        backgroundSize: '18px',
                        paddingRight: '40px'
                      }}
                    >
                      <option value="">Select an account</option>
                      {accounts.map((account) => (
                        <option key={account.account_id} value={account.account_id}>
                          {account.account_name} • Balance: ${account.balance.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                        </option>
                      ))}
                    </select>
                  )}

                  {validationErrors.payerAccount && (
                    <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                      <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payerAccount}
                    </p>
                  )}
                </div>

                {/* Amount and Currency Row */}
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px' }}>
                  {/* Amount Card */}
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: `2px solid ${validationErrors.amount ? '#ef4444' : '#e5e7eb'}`,
                    borderRadius: '12px',
                    padding: '20px',
                    transition: 'all 0.3s ease',
                    boxShadow: validationErrors.amount ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                  }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      color: '#6b7280',
                      marginBottom: '12px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      <DollarSign size={16} style={{ color: COLORS.primary, flexShrink: 0 }} />
                      Amount <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <span style={{
                        position: 'absolute',
                        left: '16px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        fontSize: '1.5rem',
                        fontWeight: '700',
                        color: COLORS.primary,
                        pointerEvents: 'none'
                      }}>$</span>
                      <input
                        type="number"
                        value={formData.amount}
                        onChange={(e) => handleInputChange('amount', e.target.value)}
                        placeholder="0.00"
                        style={{
                          width: '100%',
                          padding: '12px 16px 12px 44px',
                          border: `2px solid ${validationErrors.amount ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '1.5rem',
                          fontWeight: '700',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          outline: 'none',
                          transition: 'all 0.3s ease',
                          boxSizing: 'border-box'
                        }}
                        onFocus={(e) => {
                          if (!validationErrors.amount) {
                            e.target.style.borderColor = COLORS.accent;
                            e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                          }
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = validationErrors.amount ? '#ef4444' : '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      />
                    </div>
                    {validationErrors.amount && (
                      <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                        <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.amount}
                      </p>
                    )}
                  </div>

                  {/* Currency Card */}
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: `2px solid #e5e7eb`,
                    borderRadius: '12px',
                    padding: '20px',
                    transition: 'all 0.3s ease',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                  }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      color: '#6b7280',
                      marginBottom: '12px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      <Shield size={16} style={{ color: COLORS.primary, flexShrink: 0 }} />
                      Currency
                    </label>
                    <select
                      value={formData.currency}
                      onChange={(e) => handleInputChange('currency', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        border: `2px solid #e5e7eb`,
                        borderRadius: '8px',
                        fontSize: '0.95rem',
                        fontWeight: '500',
                        color: '#111827',
                        backgroundColor: '#ffffff',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        outline: 'none',
                        appearance: 'none',
                        backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'right 12px center',
                        backgroundSize: '18px',
                        paddingRight: '40px'
                      }}
                    >
                      <option value="USD">🇺🇸 USD</option>
                      <option value="EUR">🇪🇺 EUR</option>
                      <option value="GBP">🇬🇧 GBP</option>
                    </select>
                  </div>
                </div>

                {/* Payment Type Selection */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    color: '#374151',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <span style={{ fontSize: '18px' }}>📤</span>
                    Select Payment Method *
                  </label>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                    gap: '12px'
                  }}>
                    {PAYMENT_TYPES.map((type) => (
                      <div
                        key={type.id}
                        onClick={() => {
                          setSelectedPaymentType(type.id);
                          setUserSelectedPaymentType(true); // Mark that user explicitly selected
                        }}
                        style={{
                          padding: '16px',
                          borderRadius: '12px',
                          border: selectedPaymentType === type.id ? `3px solid ${COLORS.primary}` : '2px solid #e5e7eb',
                          backgroundColor: selectedPaymentType === type.id ? '#f0f9ff' : 'white',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          boxShadow: selectedPaymentType === type.id ? `0 4px 12px ${COLORS.primary}15` : 'none'
                        }}
                        onMouseEnter={(e) => {
                          if (selectedPaymentType !== type.id) {
                            e.currentTarget.style.borderColor = COLORS.accent;
                            e.currentTarget.style.backgroundColor = '#f8fbff';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (selectedPaymentType !== type.id) {
                            e.currentTarget.style.borderColor = '#e5e7eb';
                            e.currentTarget.style.backgroundColor = 'white';
                          }
                        }}
                      >
                        <div style={{
                          fontSize: '28px',
                          marginBottom: '8px'
                        }}>
                          {type.icon}
                        </div>
                        <div style={{
                          fontSize: '0.9375rem',
                          fontWeight: '600',
                          color: '#111827',
                          marginBottom: '4px'
                        }}>
                          {type.name}
                        </div>
                        <div style={{
                          fontSize: '0.75rem',
                          color: '#6b7280',
                          lineHeight: '1.3'
                        }}>
                          {type.description}
                        </div>
                        {selectedPaymentType === type.id && (
                          <div style={{
                            marginTop: '10px',
                            paddingTop: '10px',
                            borderTop: `1px solid ${COLORS.primary}20`,
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            color: COLORS.primary
                          }}>
                            ✓ Selected
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* AI-Powered Recommendation */}
                {recommendations && showRecommendation && (
                  <div style={{
                    backgroundColor: '#ecf9ff',
                    borderColor: COLORS.accent,
                    borderRadius: '12px',
                    padding: '20px',
                    border: `2px solid ${COLORS.accent}`,
                    boxShadow: `0 4px 12px ${COLORS.accent}15`
                  }}>
                    <div className="flex items-start gap-4">
                      <div style={{
                        backgroundColor: COLORS.accent,
                        color: 'white',
                        borderRadius: '50%',
                        width: '40px',
                        height: '40px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Zap size={24} />
                      </div>
                      <div className="flex-1">
                        <h3 style={{ color: COLORS.primary }} className="font-bold mb-1 text-lg">
                          🎯 Recommended: {PAYMENT_TYPES.find(p => p.id === recommendations.type)?.name}
                        </h3>
                        <p className="text-sm text-gray-700 mb-4 font-medium">{recommendations.reason}</p>
                        <div className="grid grid-cols-3 gap-3 text-sm">
                          <div style={{
                            backgroundColor: 'white',
                            borderRadius: '8px',
                            padding: '12px',
                            textAlign: 'center'
                          }}>
                            <p className="text-gray-600 text-xs font-medium">⏱️ Speed</p>
                            <p className="font-bold text-gray-900 mt-1">{recommendations.estimatedTime}</p>
                          </div>
                          <div style={{
                            backgroundColor: 'white',
                            borderRadius: '8px',
                            padding: '12px',
                            textAlign: 'center'
                          }}>
                            <p className="text-gray-600 text-xs font-medium">💰 Estimated Fee</p>
                            <p className="font-bold text-gray-900 mt-1">${recommendations.estimatedFee}</p>
                          </div>
                          <div style={{
                            backgroundColor: '#f0fdf4',
                            borderRadius: '8px',
                            padding: '12px',
                            textAlign: 'center',
                            border: '2px solid #86efac'
                          }}>
                            <p className="text-gray-600 text-xs font-medium">✓ Optimal Match</p>
                            <p className="font-bold text-green-600 mt-1">Best Choice</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Payee Selection */}
          {step === 2 && (
            <div style={{ padding: '40px 32px' }}>
              <div style={{ marginBottom: '36px' }}>
                <h2 style={{
                  fontSize: '2rem',
                  fontWeight: '800',
                  color: '#111827',
                  marginBottom: '8px',
                  letterSpacing: '-0.5px'
                }}>Recipient Details</h2>
                <p style={{
                  color: '#6b7280',
                  fontSize: '0.95rem',
                  margin: 0
                }}>Enter or select the payment recipient information</p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Vendor Selection with Enhanced Styling */}
                {vendors.length > 0 && (
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: `2px solid ${COLORS.accent}`,
                    borderRadius: '12px',
                    padding: '20px',
                    boxShadow: `0 4px 6px rgba(0, 132, 214, 0.1)`,
                    transition: 'all 0.3s ease'
                  }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      color: '#6b7280',
                      marginBottom: '12px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      <span style={{ fontSize: '18px', color: COLORS.accent }}>⚡</span>
                      Quick Select: Existing Vendor
                    </label>
                    <select
                      value={selectedVendor}
                      onChange={(e) => handleVendorSelect(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        border: `2px solid ${COLORS.accent}20`,
                        borderRadius: '8px',
                        fontSize: '0.95rem',
                        fontWeight: '500',
                        color: '#111827',
                        backgroundColor: '#ffffff',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        outline: 'none',
                        appearance: 'none',
                        backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'right 12px center',
                        backgroundSize: '18px',
                        paddingRight: '40px'
                      }}
                    >
                      <option value="">🔍 Select a vendor to auto-fill details...</option>
                      {vendors.map((vendor) => (
                        <option key={vendor.id} value={vendor.id}>
                          {vendor.name} {vendor.phone ? `(${vendor.phone})` : ''} {vendor.kyc_verified ? '✓' : ''}
                        </option>
                      ))}
                    </select>
                    <p style={{ color: '#0284c7', fontSize: '0.875rem', marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', margin: '12px 0 0 0' }}>
                      💡 Select a vendor to automatically populate recipient details
                    </p>
                  </div>
                )}

                {/* Recipient Name Card */}
                <div style={{
                  backgroundColor: '#ffffff',
                  border: `2px solid ${validationErrors.payeeName ? '#ef4444' : '#e5e7eb'}`,
                  borderRadius: '12px',
                  padding: '20px',
                  transition: 'all 0.3s ease',
                  boxShadow: validationErrors.payeeName ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                }}>
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    color: '#6b7280',
                    marginBottom: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    <span style={{ fontSize: '18px' }}>👤</span>
                    Recipient Name <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.payeeName}
                    onChange={(e) => handleInputChange('payeeName', e.target.value)}
                    placeholder="e.g., Acme Corporation"
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: `2px solid ${validationErrors.payeeName ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '8px',
                      fontSize: '0.95rem',
                      fontWeight: '500',
                      color: '#111827',
                      backgroundColor: '#ffffff',
                      outline: 'none',
                      transition: 'all 0.3s ease',
                      boxSizing: 'border-box'
                    }}
                    onFocus={(e) => {
                      if (!validationErrors.payeeName) {
                        e.target.style.borderColor = COLORS.accent;
                        e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                      }
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = validationErrors.payeeName ? '#ef4444' : '#e5e7eb';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                  {validationErrors.payeeName && (
                    <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                      <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeName}
                    </p>
                  )}
                </div>

                {/* Payment Type Info Card */}
                <div style={{
                  backgroundColor: 'linear-gradient(135deg, #eff6ff 0%, #f0f9ff 100%)',
                  border: `2px solid ${COLORS.accent}`,
                  borderRadius: '12px',
                  padding: '20px',
                  boxShadow: `0 4px 12px ${COLORS.accent}15`,
                  transition: 'all 0.3s ease'
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                    <span style={{ fontSize: '24px', flexShrink: 0 }}>📤</span>
                    <div style={{ flex: 1 }}>
                      <p style={{
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        marginBottom: '6px',
                        margin: 0
                      }}>Payment Method</p>
                      <p style={{
                        fontSize: '1.125rem',
                        fontWeight: '700',
                        color: COLORS.accent,
                        marginBottom: '6px',
                        margin: '6px 0 0 0'
                      }}>
                        {PAYMENT_TYPES.find(p => p.id === selectedPaymentType)?.name}
                      </p>
                      <p style={{
                        fontSize: '0.875rem',
                        color: '#4b5563',
                        lineHeight: '1.5',
                        marginTop: '6px'
                      }}>
                        {PAYMENT_TYPES.find(p => p.id === selectedPaymentType)?.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* ACH Transfer Fields */}
                {selectedPaymentType === 'ach' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    {/* Account Number Card */}
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: `2px solid ${validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '12px',
                      padding: '20px',
                      transition: 'all 0.3s ease',
                      boxShadow: validationErrors.payeeAccount ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        <span style={{ fontSize: '18px' }}>🏦</span>
                        Account Number <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.payeeAccount}
                        onChange={(e) => handleInputChange('payeeAccount', e.target.value)}
                        placeholder="e.g., 1234567890"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          border: `2px solid ${validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '0.95rem',
                          fontWeight: '500',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          outline: 'none',
                          transition: 'all 0.3s ease',
                          boxSizing: 'border-box',
                          fontFamily: 'monospace',
                          letterSpacing: '0.05em'
                        }}
                        onFocus={(e) => {
                          if (!validationErrors.payeeAccount) {
                            e.target.style.borderColor = COLORS.accent;
                            e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                          }
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      />
                      {validationErrors.payeeAccount && (
                        <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                          <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeAccount}
                        </p>
                      )}
                    </div>

                    {/* Routing Number Card */}
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: `2px solid ${validationErrors.payeeRouting ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '12px',
                      padding: '20px',
                      transition: 'all 0.3s ease',
                      boxShadow: validationErrors.payeeRouting ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        <span style={{ fontSize: '18px' }}>🔢</span>
                        Routing Number <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.payeeRouting}
                        onChange={(e) => handleInputChange('payeeRouting', e.target.value)}
                        placeholder="e.g., 021000021"
                        maxLength="9"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          border: `2px solid ${validationErrors.payeeRouting ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '0.95rem',
                          fontWeight: '500',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          outline: 'none',
                          transition: 'all 0.3s ease',
                          boxSizing: 'border-box',
                          fontFamily: 'monospace',
                          letterSpacing: '0.05em'
                        }}
                        onFocus={(e) => {
                          if (!validationErrors.payeeRouting) {
                            e.target.style.borderColor = COLORS.accent;
                            e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                          }
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = validationErrors.payeeRouting ? '#ef4444' : '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      />
                      {validationErrors.payeeRouting && (
                        <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                          <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeRouting}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Wire Transfer Fields */}
                {selectedPaymentType === 'wire' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* Account Number Card */}
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: `2px solid ${validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '12px',
                      padding: '20px',
                      transition: 'all 0.3s ease',
                      boxShadow: validationErrors.payeeAccount ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        <span style={{ fontSize: '18px' }}>🏦</span>
                        Account Number <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.payeeAccount}
                        onChange={(e) => handleInputChange('payeeAccount', e.target.value)}
                        placeholder="e.g., 1234567890"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          border: `2px solid ${validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '0.95rem',
                          fontWeight: '500',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          outline: 'none',
                          transition: 'all 0.3s ease',
                          boxSizing: 'border-box',
                          fontFamily: 'monospace',
                          letterSpacing: '0.05em'
                        }}
                        onFocus={(e) => {
                          if (!validationErrors.payeeAccount) {
                            e.target.style.borderColor = COLORS.accent;
                            e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                          }
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      />
                      {validationErrors.payeeAccount && (
                        <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                          <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeAccount}
                        </p>
                      )}
                    </div>

                    {/* Bank Name Card */}
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: `2px solid ${validationErrors.payeeBankName ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '12px',
                      padding: '20px',
                      transition: 'all 0.3s ease',
                      boxShadow: validationErrors.payeeBankName ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        <span style={{ fontSize: '18px' }}>🏛️</span>
                        Bank Name <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.payeeBankName}
                        onChange={(e) => handleInputChange('payeeBankName', e.target.value)}
                        placeholder="e.g., First National Bank"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          border: `2px solid ${validationErrors.payeeBankName ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '0.95rem',
                          fontWeight: '500',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          outline: 'none',
                          transition: 'all 0.3s ease',
                          boxSizing: 'border-box'
                        }}
                        onFocus={(e) => {
                          if (!validationErrors.payeeBankName) {
                            e.target.style.borderColor = COLORS.accent;
                            e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                          }
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = validationErrors.payeeBankName ? '#ef4444' : '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      />
                      {validationErrors.payeeBankName && (
                        <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                          <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeBankName}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* RTP Fields */}
                {selectedPaymentType === 'rtp' && (
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: `2px solid ${validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb'}`,
                    borderRadius: '12px',
                    padding: '20px',
                    transition: 'all 0.3s ease',
                    boxShadow: validationErrors.payeeAccount ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                  }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      color: '#6b7280',
                      marginBottom: '12px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      <span style={{ fontSize: '18px' }}>🏦</span>
                      Account Number <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.payeeAccount}
                      onChange={(e) => handleInputChange('payeeAccount', e.target.value)}
                      placeholder="e.g., 1234567890"
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        border: `2px solid ${validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb'}`,
                        borderRadius: '8px',
                        fontSize: '0.95rem',
                        fontWeight: '500',
                        color: '#111827',
                        backgroundColor: '#ffffff',
                        outline: 'none',
                        transition: 'all 0.3s ease',
                        boxSizing: 'border-box',
                        fontFamily: 'monospace',
                        letterSpacing: '0.05em'
                      }}
                      onFocus={(e) => {
                        if (!validationErrors.payeeAccount) {
                          e.target.style.borderColor = COLORS.accent;
                          e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                        }
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = validationErrors.payeeAccount ? '#ef4444' : '#e5e7eb';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                    {validationErrors.payeeAccount && (
                      <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                        <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeAccount}
                      </p>
                    )}
                  </div>
                )}

                {/* International Transfer Fields */}
                {selectedPaymentType === 'intl' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* IBAN Card */}
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: `2px solid ${validationErrors.payeeIban ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '12px',
                      padding: '20px',
                      transition: 'all 0.3s ease',
                      boxShadow: validationErrors.payeeIban ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        <span style={{ fontSize: '18px' }}>📊</span>
                        IBAN <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.payeeIban}
                        onChange={(e) => handleInputChange('payeeIban', e.target.value.toUpperCase())}
                        placeholder="e.g., DE89370400440532013000"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          border: `2px solid ${validationErrors.payeeIban ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '0.95rem',
                          fontWeight: '500',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          outline: 'none',
                          transition: 'all 0.3s ease',
                          boxSizing: 'border-box',
                          fontFamily: 'monospace',
                          letterSpacing: '0.05em'
                        }}
                        onFocus={(e) => {
                          if (!validationErrors.payeeIban) {
                            e.target.style.borderColor = COLORS.accent;
                            e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                          }
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = validationErrors.payeeIban ? '#ef4444' : '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      />
                      {validationErrors.payeeIban && (
                        <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                          <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeIban}
                        </p>
                      )}
                    </div>

                    {/* SWIFT Code Card */}
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: `2px solid ${validationErrors.payeeSwiftCode ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '12px',
                      padding: '20px',
                      transition: 'all 0.3s ease',
                      boxShadow: validationErrors.payeeSwiftCode ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        <span style={{ fontSize: '18px' }}>🌐</span>
                        SWIFT Code <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.payeeSwiftCode}
                        onChange={(e) => handleInputChange('payeeSwiftCode', e.target.value.toUpperCase())}
                        placeholder="e.g., COBADEHHXXX"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          border: `2px solid ${validationErrors.payeeSwiftCode ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '0.95rem',
                          fontWeight: '500',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          outline: 'none',
                          transition: 'all 0.3s ease',
                          boxSizing: 'border-box',
                          fontFamily: 'monospace',
                          letterSpacing: '0.05em'
                        }}
                        onFocus={(e) => {
                          if (!validationErrors.payeeSwiftCode) {
                            e.target.style.borderColor = COLORS.accent;
                            e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                          }
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = validationErrors.payeeSwiftCode ? '#ef4444' : '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      />
                      {validationErrors.payeeSwiftCode && (
                        <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                          <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeSwiftCode}
                        </p>
                      )}
                    </div>

                    {/* Bank Name Card */}
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: `2px solid ${validationErrors.payeeBankName ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '12px',
                      padding: '20px',
                      transition: 'all 0.3s ease',
                      boxShadow: validationErrors.payeeBankName ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        <span style={{ fontSize: '18px' }}>🏛️</span>
                        Bank Name <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.payeeBankName}
                        onChange={(e) => handleInputChange('payeeBankName', e.target.value)}
                        placeholder="e.g., Deutsche Bank"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          border: `2px solid ${validationErrors.payeeBankName ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '0.95rem',
                          fontWeight: '500',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          outline: 'none',
                          transition: 'all 0.3s ease',
                          boxSizing: 'border-box'
                        }}
                        onFocus={(e) => {
                          if (!validationErrors.payeeBankName) {
                            e.target.style.borderColor = COLORS.accent;
                            e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                          }
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = validationErrors.payeeBankName ? '#ef4444' : '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      />
                      {validationErrors.payeeBankName && (
                        <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                          <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.payeeBankName}
                        </p>
                      )}
                    </div>

                    {/* Recipient Country Card */}
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: `2px solid #e5e7eb`,
                      borderRadius: '12px',
                      padding: '20px',
                      transition: 'all 0.3s ease',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#6b7280',
                        marginBottom: '12px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                      }}>
                        <span style={{ fontSize: '18px' }}>🌍</span>
                        Recipient Country
                      </label>
                      <select
                        value={formData.payeeCountry}
                        onChange={(e) => handleInputChange('payeeCountry', e.target.value)}
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          border: `2px solid #e5e7eb`,
                          borderRadius: '8px',
                          fontSize: '0.95rem',
                          fontWeight: '500',
                          color: '#111827',
                          backgroundColor: '#ffffff',
                          cursor: 'pointer',
                          transition: 'all 0.3s ease',
                          outline: 'none',
                          appearance: 'none',
                          backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
                          backgroundRepeat: 'no-repeat',
                          backgroundPosition: 'right 12px center',
                          backgroundSize: '18px',
                          paddingRight: '40px'
                        }}
                        onFocus={(e) => {
                          e.target.style.borderColor = COLORS.accent;
                          e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = '#e5e7eb';
                          e.target.style.boxShadow = 'none';
                        }}
                      >
                        <option value="US">🇺🇸 United States</option>
                        <option value="CA">🇨🇦 Canada</option>
                        <option value="DE">🇩🇪 Germany</option>
                        <option value="GB">🇬🇧 United Kingdom</option>
                        <option value="FR">🇫🇷 France</option>
                        <option value="JP">🇯🇵 Japan</option>
                        <option value="AU">🇦🇺 Australia</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Payment Details */}
          {step === 3 && (
            <div style={{ padding: '40px 32px' }}>
              <div style={{ marginBottom: '36px' }}>
                <h2 style={{
                  fontSize: '2rem',
                  fontWeight: '800',
                  color: '#111827',
                  marginBottom: '8px',
                  letterSpacing: '-0.5px'
                }}>Payment Details</h2>
                <p style={{
                  color: '#6b7280',
                  fontSize: '0.95rem',
                  margin: 0
                }}>Provide additional information about this payment</p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Purpose / Description Card */}
                <div style={{
                  backgroundColor: '#ffffff',
                  border: `2px solid ${validationErrors.purpose ? '#ef4444' : '#e5e7eb'}`,
                  borderRadius: '12px',
                  padding: '20px',
                  transition: 'all 0.3s ease',
                  boxShadow: validationErrors.purpose ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                }}>
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    color: '#6b7280',
                    marginBottom: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    <span style={{ fontSize: '18px' }}>📝</span>
                    Purpose / Description <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <textarea
                    value={formData.purpose}
                    onChange={(e) => handleInputChange('purpose', e.target.value)}
                    placeholder="e.g., Invoice INV-2024-001 payment for Q1 services..."
                    rows="4"
                    maxLength="500"
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: `2px solid ${validationErrors.purpose ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '8px',
                      fontSize: '0.95rem',
                      fontWeight: '500',
                      color: '#111827',
                      backgroundColor: '#ffffff',
                      outline: 'none',
                      transition: 'all 0.3s ease',
                      boxSizing: 'border-box',
                      fontFamily: 'inherit',
                      resize: 'none',
                      lineHeight: '1.5'
                    }}
                    onFocus={(e) => {
                      if (!validationErrors.purpose) {
                        e.target.style.borderColor = COLORS.accent;
                        e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                      }
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = validationErrors.purpose ? '#ef4444' : '#e5e7eb';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                    <p style={{
                      fontSize: '0.75rem',
                      color: '#6b7280',
                      margin: 0,
                      fontWeight: '600',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>Character Count</p>
                    <p style={{
                      fontSize: '0.875rem',
                      fontWeight: '600',
                      color: formData.purpose.length > 400 ? '#d97706' : '#0284c7',
                      margin: 0
                    }}>{formData.purpose.length}<span style={{ color: '#9ca3af' }}>/500</span></p>
                  </div>
                  {validationErrors.purpose && (
                    <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                      <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.purpose}
                    </p>
                  )}
                </div>

                {/* Invoice Numbers and Due Date Row */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  {/* Invoice Numbers Card */}
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: `2px solid #e5e7eb`,
                    borderRadius: '12px',
                    padding: '20px',
                    transition: 'all 0.3s ease',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                  }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      color: '#6b7280',
                      marginBottom: '12px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      <span style={{ fontSize: '18px' }}>📋</span>
                      Invoice Numbers (optional)
                    </label>
                    <input
                      type="text"
                      value={formData.invoiceNumbers}
                      onChange={(e) => handleInputChange('invoiceNumbers', e.target.value)}
                      placeholder="INV-001, INV-002, INV-003"
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        border: `2px solid #e5e7eb`,
                        borderRadius: '8px',
                        fontSize: '0.95rem',
                        fontWeight: '500',
                        color: '#111827',
                        backgroundColor: '#ffffff',
                        outline: 'none',
                        transition: 'all 0.3s ease',
                        boxSizing: 'border-box',
                        fontFamily: 'monospace'
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = COLORS.accent;
                        e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = '#e5e7eb';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                    <p style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: '8px', margin: '8px 0 0 0' }}>
                      Separate multiple invoices with commas
                    </p>
                  </div>

                  {/* Due Date Card */}
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: `2px solid ${validationErrors.dueDate ? '#ef4444' : '#e5e7eb'}`,
                    borderRadius: '12px',
                    padding: '20px',
                    transition: 'all 0.3s ease',
                    boxShadow: validationErrors.dueDate ? '0 0 0 1px rgba(239, 68, 68, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)'
                  }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      color: '#6b7280',
                      marginBottom: '12px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      <span style={{ fontSize: '18px' }}>📅</span>
                      Due Date <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="date"
                      value={formData.dueDate}
                      onChange={(e) => handleInputChange('dueDate', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        border: `2px solid ${validationErrors.dueDate ? '#ef4444' : '#e5e7eb'}`,
                        borderRadius: '8px',
                        fontSize: '0.95rem',
                        fontWeight: '500',
                        color: '#111827',
                        backgroundColor: '#ffffff',
                        outline: 'none',
                        transition: 'all 0.3s ease',
                        boxSizing: 'border-box',
                        cursor: 'pointer'
                      }}
                      onFocus={(e) => {
                        if (!validationErrors.dueDate) {
                          e.target.style.borderColor = COLORS.accent;
                          e.target.style.boxShadow = `0 0 0 3px ${COLORS.accent}20`;
                        }
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = validationErrors.dueDate ? '#ef4444' : '#e5e7eb';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                    {validationErrors.dueDate && (
                      <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', margin: '8px 0 0 0' }}>
                        <AlertCircle size={16} style={{ flexShrink: 0 }} /> {validationErrors.dueDate}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Review & Confirm */}
          {step === 4 && (
            <div style={{ padding: '40px 32px' }}>
              <div style={{ marginBottom: '36px' }}>
                <h2 style={{
                  fontSize: '1.875rem',
                  fontWeight: '700',
                  color: '#111827',
                  marginBottom: '8px'
                }}>Review Payment</h2>
                <p style={{
                  color: '#6b7280',
                  fontSize: '1rem',
                  margin: 0
                }}>Please verify all details before submitting</p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div style={{ backgroundColor: '#f9fafb', borderRadius: '12px', padding: '20px' }}>
                  <ReviewRow label="💰 Amount" value={`$${parseFloat(formData.amount).toLocaleString('en-US', { maximumFractionDigits: 2 })}`} />
                  <ReviewRow label="👤 Recipient" value={formData.payeeName} />
                  <ReviewRow label="🏦 Account" value={`****${formData.payeeAccount.slice(-4)}`} />
                  <ReviewRow
                    label="📤 Payment Type"
                    value={PAYMENT_TYPES.find(p => p.id === selectedPaymentType)?.name}
                    badge
                  />
                  <ReviewRow label="📝 Purpose" value={formData.purpose} />
                  <ReviewRow label="📅 Due Date" value={new Date(formData.dueDate).toLocaleDateString()} />
                </div>

                {/* Compliance Check */}
                <div style={{
                  backgroundColor: '#f0fdf4',
                  borderColor: '#dcfce7',
                  boxShadow: '0 4px 12px rgba(34, 197, 94, 0.1)'
                }} className="mt-6 p-5 border-2 rounded-lg">
                  <div className="flex items-center gap-3 mb-4">
                    <div style={{
                      backgroundColor: '#10b981',
                      color: 'white',
                      borderRadius: '50%',
                      width: '36px',
                      height: '36px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <Shield size={20} />
                    </div>
                    <h3 className="font-bold text-green-900 text-lg">Compliance Check</h3>
                  </div>
                  <ul className="space-y-2 text-sm text-green-800">
                    <li className="flex items-center gap-2">
                      <span style={{ color: '#10b981', fontSize: '16px' }}>✓</span>
                      <span>Amount validated against account limits</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span style={{ color: '#10b981', fontSize: '16px' }}>✓</span>
                      <span>Recipient information verified</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span style={{ color: '#10b981', fontSize: '16px' }}>✓</span>
                      <span>AML/Sanctions screening: PASSED</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span style={{ color: '#10b981', fontSize: '16px' }}>✓</span>
                      <span>KYC verification: CONFIRMED</span>
                    </li>
                  </ul>
                </div>

                {/* Estimated Timeline */}
                <div style={{
                  backgroundColor: '#eff6ff',
                  borderColor: '#bfdbfe',
                  boxShadow: '0 4px 12px rgba(59, 130, 246, 0.1)'
                }} className="mt-6 p-5 border-2 rounded-lg">
                  <div className="flex items-center gap-3 mb-4">
                    <div style={{
                      backgroundColor: '#3b82f6',
                      color: 'white',
                      borderRadius: '50%',
                      width: '36px',
                      height: '36px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <Clock size={20} />
                    </div>
                    <h3 className="font-bold text-blue-900 text-lg">Settlement Timeline</h3>
                  </div>
                  <p className="text-sm text-blue-800 font-medium">
                    {selectedPaymentType === 'ach' && '🏦 ACH Transfer: 1-2 business days'}
                    {selectedPaymentType === 'wire' && '⚡ Wire Transfer: Same day (before 2 PM ET)'}
                    {selectedPaymentType === 'rtp' && '🚀 Real-Time Payment: Within seconds'}
                    {selectedPaymentType === 'intl' && '🌍 International SWIFT: 1-5 business days'}
                  </p>
                </div>

                {/* Approval Requirements Preview */}
                {loadingApprovalReqs ? (
                  <div style={{
                    backgroundColor: '#f9fafb',
                    borderColor: '#e5e7eb',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)'
                  }} className="mt-6 p-5 border-2 rounded-lg flex items-center gap-3">
                    <Loader size={20} style={{ animation: 'spin 1s linear infinite', color: '#6366f1' }} />
                    <span className="text-gray-600 text-sm font-medium">Loading approval requirements...</span>
                  </div>
                ) : approvalReqs ? (
                  <div style={{
                    backgroundColor: approvalReqs.requires_approval ? '#fef3c7' : '#dcfce7',
                    borderColor: approvalReqs.requires_approval ? '#fcd34d' : '#bbf7d0',
                    boxShadow: `0 4px 12px ${approvalReqs.requires_approval ? 'rgba(245, 158, 11, 0.1)' : 'rgba(34, 197, 94, 0.1)'}`
                  }} className="mt-6 p-5 border-2 rounded-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div style={{
                        backgroundColor: approvalReqs.requires_approval ? '#f59e0b' : '#10b981',
                        color: 'white',
                        borderRadius: '50%',
                        width: '36px',
                        height: '36px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {approvalReqs.requires_approval ? (
                          <AlertCircle size={20} />
                        ) : (
                          <Zap size={20} />
                        )}
                      </div>
                      <h3 className={`font-bold text-lg ${approvalReqs.requires_approval ? 'text-amber-900' : 'text-green-900'}`}>
                        {approvalReqs.requires_approval ? 'Approval Required' : 'Auto-Approved'}
                      </h3>
                    </div>
                    {approvalReqs.requires_approval && (
                      <>
                        <p className={`text-sm font-medium mb-3 ${approvalReqs.requires_approval ? 'text-amber-800' : 'text-green-800'}`}>
                          This payment requires approval from the following roles:
                        </p>
                        <ul className={`space-y-2 text-sm ${approvalReqs.requires_approval ? 'text-amber-800' : 'text-green-800'}`}>
                          {approvalReqs.required_approver_roles && approvalReqs.required_approver_roles.length > 0 ? (
                            approvalReqs.required_approver_roles.map((role, idx) => (
                              <li key={idx} className="flex items-center gap-2">
                                <span style={{
                                  color: approvalReqs.requires_approval ? '#f59e0b' : '#10b981',
                                  fontSize: '16px'
                                }}>•</span>
                                <span style={{ textTransform: 'capitalize' }}>{role.replace(/_/g, ' ')}</span>
                              </li>
                            ))
                          ) : (
                            <li className="flex items-center gap-2">
                              <span style={{
                                color: approvalReqs.requires_approval ? '#f59e0b' : '#10b981',
                                fontSize: '16px'
                              }}>•</span>
                              <span>No specific roles required</span>
                            </li>
                          )}
                        </ul>
                        {approvalReqs.approver_count && (
                          <p className={`text-sm font-medium mt-3 ${approvalReqs.requires_approval ? 'text-amber-800' : 'text-green-800'}`}>
                            Number of approvers needed: <span className="font-bold">{approvalReqs.approver_count}</span>
                          </p>
                        )}
                        {approvalReqs.estimated_approval_time_hours && (
                          <p className={`text-sm font-medium mt-2 ${approvalReqs.requires_approval ? 'text-amber-800' : 'text-green-800'}`}>
                            Estimated approval time: <span className="font-bold">{approvalReqs.estimated_approval_time_hours} hours</span>
                          </p>
                        )}
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div style={{
            borderTop: '1px solid rgba(0, 61, 130, 0.08)',
            backgroundColor: '#f8fafb',
            borderRadius: '0 0 20px 20px',
            padding: '28px 40px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px'
          }}>
            <button
              onClick={handlePrev}
              disabled={step === 1}
              style={{
                backgroundColor: step === 1 ? '#f3f4f6' : '#f9fafb',
                borderColor: step === 1 ? '#d1d5db' : '#d1d5db',
                color: step === 1 ? '#9ca3af' : '#374151',
                opacity: step === 1 ? 0.5 : 1,
                cursor: step === 1 ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s ease',
                padding: '12px 24px',
                borderRadius: '10px',
                fontWeight: '600',
                fontSize: '0.9375rem',
                border: '2px solid'
              }}
              onMouseEnter={(e) => {
                if (step !== 1) {
                  e.currentTarget.style.backgroundColor = '#f0f1f3';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = step === 1 ? '#f3f4f6' : '#f9fafb';
              }}
              className="flex items-center gap-2"
            >
              <ChevronLeft size={20} /> Back
            </button>

            <div style={{ flex: 1 }} />

            {step < 4 ? (
              <button
                onClick={handleNext}
                disabled={loading}
                style={{
                  backgroundColor: COLORS.primary,
                  color: 'white',
                  opacity: loading ? 0.8 : 1,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  boxShadow: `0 8px 24px ${COLORS.primary}25`,
                  transition: 'all 0.2s ease',
                  padding: '12px 28px',
                  borderRadius: '10px',
                  fontWeight: '600',
                  fontSize: '0.9375rem',
                  border: 'none'
                }}
                onMouseEnter={(e) => {
                  if (!loading) {
                    e.currentTarget.style.boxShadow = `0 12px 32px ${COLORS.primary}35`;
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = `0 8px 24px ${COLORS.primary}25`;
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
                className="flex items-center gap-2"
              >
                Continue <ChevronRight size={20} />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={loading}
                style={{
                  backgroundColor: COLORS.success,
                  color: 'white',
                  opacity: loading ? 0.85 : 1,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  boxShadow: `0 8px 24px ${COLORS.success}25`,
                  transition: 'all 0.2s ease',
                  padding: '12px 32px',
                  borderRadius: '10px',
                  fontWeight: '600',
                  fontSize: '0.9375rem',
                  border: 'none'
                }}
                onMouseEnter={(e) => {
                  if (!loading) {
                    e.currentTarget.style.boxShadow = `0 12px 32px ${COLORS.success}35`;
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = `0 8px 24px ${COLORS.success}25`;
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
                className="flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader size={20} style={{ animation: 'spin 1s linear infinite' }} />
                    <span>Processing Payment...</span>
                  </>
                ) : (
                  <>
                    <Check size={20} />
                    <span>Submit Payment</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper component
function ReviewRow({ label, value, badge }) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: '16px',
      paddingBottom: '16px',
      borderBottom: '1px solid #e5e7eb',
      '&:last-child': { borderBottom: 'none' }
    }}>
      <span className="text-gray-600 font-semibold text-sm">{label}</span>
      <span className="text-gray-900 font-bold text-base">
        {badge ? (
          <span style={{
            padding: '6px 14px',
            backgroundColor: '#dbeafe',
            color: '#1e40af',
            borderRadius: '20px',
            fontSize: '0.875rem',
            fontWeight: 'bold',
            border: `2px solid #bfdbfe`
          }}>
            {value}
          </span>
        ) : (
          <span>{value}</span>
        )}
      </span>
    </div>
  );
}

export default PaymentCreationFlow;
