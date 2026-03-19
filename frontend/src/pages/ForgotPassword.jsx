import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Loader } from 'lucide-react'
import { API_BASE_URL } from '../context/AuthContext'
import '../styles/Auth.css'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1) // 1: email, 2: reset code, 3: new password
  const [email, setEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const handleStep1 = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })

      if (!response.ok) throw new Error('Request failed')

      setMessage('Check your email for the reset code')
      setStep(2)
    } catch (err) {
      setError(err.message || 'Failed to send reset link')
    } finally {
      setLoading(false)
    }
  }

  const handleStep2 = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/verify-reset-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, reset_code: resetCode })
      })

      if (!response.ok) throw new Error('Invalid reset code')

      setMessage('Enter your new password')
      setStep(3)
    } catch (err) {
      setError(err.message || 'Invalid reset code')
    } finally {
      setLoading(false)
    }
  }

  const handleStep3 = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match')
      setLoading(false)
      return
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters')
      setLoading(false)
      return
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          reset_code: resetCode,
          new_password: newPassword
        })
      })

      if (!response.ok) throw new Error('Reset failed')

      setMessage('Password reset successful! Redirecting to login...')
      setTimeout(() => navigate('/login'), 2000)
    } catch (err) {
      setError(err.message || 'Failed to reset password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card" style={{ maxWidth: '420px' }}>
        <button
          onClick={() => navigate('/login')}
          style={{
            background: 'none',
            border: 'none',
            color: '#06b6d4',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '1.5rem',
            fontWeight: 600
          }}
        >
          <ArrowLeft size={18} /> Back to Login
        </button>

        <div className="auth-header" style={{ marginBottom: '2rem' }}>
          <h1>Reset Password</h1>
          <p>Step {step} of 3</p>
        </div>

        {error && <div className="error-alert">{error}</div>}
        {message && (
          <div style={{
            padding: '0.75rem 1rem',
            background: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: '8px',
            color: '#166534',
            marginBottom: '1.5rem',
            fontSize: '0.9rem'
          }}>
            {message}
          </div>
        )}

        {/* Step 1: Email */}
        {step === 1 && (
          <form onSubmit={handleStep1}>
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
              />
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.5rem' }}>
                We'll send a reset code to your email
              </p>
            </div>
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? <Loader size={18} className="spin" /> : 'Send Reset Code'}
            </button>
          </form>
        )}

        {/* Step 2: Reset Code */}
        {step === 2 && (
          <form onSubmit={handleStep2}>
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label>Reset Code</label>
              <input
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="Enter the 6-digit code"
                maxLength="6"
                required
              />
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.5rem' }}>
                Check your email for the code
              </p>
            </div>
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? <Loader size={18} className="spin" /> : 'Verify Code'}
            </button>
          </form>
        )}

        {/* Step 3: New Password */}
        {step === 3 && (
          <form onSubmit={handleStep3}>
            <div className="form-group">
              <label>New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label>Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? <Loader size={18} className="spin" /> : 'Reset Password'}
            </button>
          </form>
        )}
      </div>

      <div className="auth-sidebar">
        <h2>Forgot Your Password?</h2>
        <p>No problem! We'll help you reset it securely.</p>
        <ul className="auth-features">
          <li>✓ Email Verification</li>
          <li>✓ Secure Reset Code</li>
          <li>✓ Instant Access</li>
        </ul>
      </div>
    </div>
  )
}
