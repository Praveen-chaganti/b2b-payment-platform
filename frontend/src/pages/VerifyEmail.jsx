import React, { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { CheckCircle, AlertCircle, Loader } from 'lucide-react'
import '../styles/Auth.css'

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState('verifying') // verifying, success, error
  const [message, setMessage] = useState('Verifying your email...')

  useEffect(() => {
    const verifyEmail = async () => {
      const token = searchParams.get('token')
      if (!token) {
        setStatus('error')
        setMessage('No verification token provided')
        return
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/register/verify/${token}`, {
          method: 'GET'
        })

        if (!response.ok) {
          throw new Error('Verification failed')
        }

        const data = await response.json()
        setStatus('success')
        setMessage(data.message || 'Email verified successfully!')

        // Redirect to login after 3 seconds
        setTimeout(() => navigate('/login'), 3000)
      } catch (error) {
        setStatus('error')
        setMessage(error.message || 'Email verification failed')
      }
    }

    verifyEmail()
  }, [searchParams, navigate])

  return (
    <div className="auth-container">
      <div className="auth-card" style={{ textAlign: 'center', minHeight: '400px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div className="auth-header">
          <div className="auth-logo">💳</div>
          <h1>Verify Email</h1>
        </div>

        {status === 'verifying' && (
          <div style={{ margin: '2rem 0' }}>
            <Loader size={48} className="spin" style={{ margin: '0 auto 1rem', color: '#06b6d4' }} />
            <p style={{ fontSize: '1.1rem', color: '#64748b' }}>{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div style={{ margin: '2rem 0' }}>
            <CheckCircle size={64} style={{ margin: '0 auto 1rem', color: '#10b981' }} />
            <p style={{ fontSize: '1.1rem', color: '#0f172a', fontWeight: 600, marginBottom: '0.5rem' }}>
              {message}
            </p>
            <p style={{ fontSize: '0.95rem', color: '#64748b' }}>
              Redirecting to login in 3 seconds...
            </p>
          </div>
        )}

        {status === 'error' && (
          <div style={{ margin: '2rem 0' }}>
            <AlertCircle size={64} style={{ margin: '0 auto 1rem', color: '#ef4444' }} />
            <p style={{ fontSize: '1.1rem', color: '#991b1b', fontWeight: 600, marginBottom: '0.5rem' }}>
              {message}
            </p>
            <button
              onClick={() => navigate('/login')}
              className="btn btn-primary"
              style={{ marginTop: '1.5rem' }}
            >
              Back to Login
            </button>
          </div>
        )}
      </div>

      <div className="auth-sidebar">
        <h2>Email Verification</h2>
        <p>Secure your account by verifying your email address.</p>
        <ul className="auth-features">
          <li>✓ Account Security</li>
          <li>✓ Email Confirmation</li>
          <li>✓ Account Activation</li>
        </ul>
      </div>
    </div>
  )
}
