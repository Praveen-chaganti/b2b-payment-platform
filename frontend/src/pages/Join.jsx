import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Mail, Lock, User, CheckCircle, AlertCircle, Loader } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { API_BASE_URL } from '../context/AuthContext'

export default function Join() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { success, error: showError } = useToast()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [invitation, setInvitation] = useState(null)
  const [invitationError, setInvitationError] = useState(null)

  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [accepted, setAccepted] = useState(false)

  const token = searchParams.get('token')

  // Fetch invitation details
  useEffect(() => {
    const fetchInvitation = async () => {
      if (!token) {
        setInvitationError('No invitation token provided')
        setLoading(false)
        return
      }

      try {
        const url = `${API_BASE_URL}/api/v1/team/invitations/${token}`
        console.log('Fetching invitation from:', url)

        const response = await fetch(url)
        console.log('Response status:', response.status)

        if (response.ok) {
          const data = await response.json()
          console.log('Invitation data:', data)

          if (data.is_expired) {
            setInvitationError('This invitation has expired. Please request a new one.')
            setLoading(false)
            return
          }

          setInvitation(data)
          setLoading(false)
        } else {
          try {
            const errorData = await response.json()
            console.error('Error response:', errorData)
            setInvitationError(errorData.detail || 'Invitation not found')
          } catch {
            console.error('Response status:', response.status)
            setInvitationError(`Error: ${response.status} - Invitation not found or server error`)
          }
          setLoading(false)
        }
      } catch (err) {
        console.error('Error fetching invitation:', err)
        setInvitationError(`Failed to load invitation details: ${err.message}`)
        setLoading(false)
      }
    }

    fetchInvitation()
  }, [token])

  const handleAccept = async (e) => {
    e.preventDefault()

    // Validation
    if (!fullName.trim()) {
      showError('Full name is required')
      return
    }

    if (password.length < 8) {
      showError('Password must be at least 8 characters')
      return
    }

    if (password !== confirmPassword) {
      showError('Passwords do not match')
      return
    }

    try {
      setSubmitting(true)

      const response = await fetch(`${API_BASE_URL}/api/v1/team/invitations/${token}/accept`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          token: token,
          full_name: fullName,
          password: password
        })
      })

      if (response.ok) {
        const data = await response.json()
        setAccepted(true)
        success('Account created successfully! Redirecting to login...')

        // Redirect to login after 2 seconds
        setTimeout(() => {
          navigate('/login')
        }, 2000)
      } else {
        const errorData = await response.json()
        showError(errorData.detail || 'Failed to accept invitation')
      }
    } catch (err) {
      console.error('Error accepting invitation:', err)
      showError('Error accepting invitation. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}>
        <div style={{ textAlign: 'center', color: 'white' }}>
          <Loader size={32} style={{ animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} />
          <p>Loading invitation details...</p>
        </div>
      </div>
    )
  }

  if (invitationError) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}>
        <div className="card" style={{
          maxWidth: '400px',
          padding: '2rem',
          textAlign: 'center'
        }}>
          <AlertCircle size={48} style={{ color: '#ef4444', marginBottom: '1rem', margin: '0 auto 1rem' }} />
          <h2 style={{ marginBottom: '1rem', color: '#1f2937' }}>Invitation Error</h2>
          <p style={{ color: '#6b7280', marginBottom: '2rem' }}>{invitationError}</p>
          <button
            onClick={() => navigate('/login')}
            style={{
              width: '100%',
              padding: '0.75rem',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600'
            }}
          >
            Go to Login
          </button>
        </div>
      </div>
    )
  }

  if (accepted) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}>
        <div className="card" style={{
          maxWidth: '400px',
          padding: '2rem',
          textAlign: 'center'
        }}>
          <CheckCircle size={48} style={{ color: '#10b981', margin: '0 auto 1rem' }} />
          <h2 style={{ marginBottom: '1rem', color: '#1f2937' }}>Welcome!</h2>
          <p style={{ color: '#6b7280', marginBottom: '1rem' }}>
            Your account has been created successfully.
          </p>
          <p style={{ color: '#6b7280', marginBottom: '2rem' }}>
            Redirecting to login...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '1rem'
    }}>
      <div className="card" style={{
        maxWidth: '450px',
        width: '100%'
      }}>
        <div style={{
          textAlign: 'center',
          marginBottom: '2rem'
        }}>
          <h1 style={{
            fontSize: '1.875rem',
            fontWeight: '700',
            color: '#1f2937',
            marginBottom: '0.5rem'
          }}>
            Accept Invitation
          </h1>
          <p style={{
            color: '#6b7280'
          }}>
            You've been invited to join a team
          </p>
        </div>

        {/* Invitation Details */}
        {invitation && (
          <div style={{
            background: '#f3f4f6',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            padding: '1rem',
            marginBottom: '2rem'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '0.75rem'
            }}>
              <Mail size={18} style={{ color: '#667eea', marginRight: '0.5rem' }} />
              <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>Email</span>
            </div>
            <p style={{
              fontWeight: '600',
              color: '#1f2937',
              marginBottom: '1rem'
            }}>
              {invitation.email}
            </p>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '0.75rem'
            }}>
              <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>Role</span>
            </div>
            <p style={{
              fontWeight: '600',
              color: '#667eea',
              marginBottom: '1rem',
              textTransform: 'capitalize'
            }}>
              {invitation.role.replace(/_/g, ' ')}
            </p>

            <div style={{
              fontSize: '0.75rem',
              color: '#9ca3af'
            }}>
              Invitation expires on {invitation.expires_at}
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleAccept}>
          {/* Full Name */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{
              display: 'block',
              marginBottom: '0.5rem',
              fontWeight: '500',
              color: '#374151'
            }}>
              Full Name
            </label>
            <div style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center'
            }}>
              <User size={18} style={{
                position: 'absolute',
                left: '12px',
                color: '#9ca3af',
                pointerEvents: 'none'
              }} />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                style={{
                  width: '100%',
                  padding: '0.75rem 0.75rem 0.75rem 2.5rem',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  fontSize: '0.875rem',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.2s'
                }}
                onFocus={(e) => e.target.style.borderColor = '#667eea'}
                onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
              />
            </div>
          </div>

          {/* Password */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{
              display: 'block',
              marginBottom: '0.5rem',
              fontWeight: '500',
              color: '#374151'
            }}>
              Password
            </label>
            <div style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center'
            }}>
              <Lock size={18} style={{
                position: 'absolute',
                left: '12px',
                color: '#9ca3af',
                pointerEvents: 'none'
              }} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password (min 8 chars)"
                style={{
                  width: '100%',
                  padding: '0.75rem 2.5rem 0.75rem 2.5rem',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  fontSize: '0.875rem',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.2s'
                }}
                onFocus={(e) => e.target.style.borderColor = '#667eea'}
                onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '12px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#9ca3af',
                  padding: '4px'
                }}
              >
                {showPassword ? '👁️' : '👁️‍🗨️'}
              </button>
            </div>
            <p style={{
              fontSize: '0.75rem',
              color: '#9ca3af',
              marginTop: '0.25rem'
            }}>
              Must be at least 8 characters
            </p>
          </div>

          {/* Confirm Password */}
          <div style={{ marginBottom: '2rem' }}>
            <label style={{
              display: 'block',
              marginBottom: '0.5rem',
              fontWeight: '500',
              color: '#374151'
            }}>
              Confirm Password
            </label>
            <div style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center'
            }}>
              <Lock size={18} style={{
                position: 'absolute',
                left: '12px',
                color: '#9ca3af',
                pointerEvents: 'none'
              }} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                style={{
                  width: '100%',
                  padding: '0.75rem 2.5rem 0.75rem 2.5rem',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  fontSize: '0.875rem',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.2s'
                }}
                onFocus={(e) => e.target.style.borderColor = '#667eea'}
                onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={submitting}
            style={{
              width: '100%',
              padding: '0.875rem',
              background: submitting
                ? '#d1d5db'
                : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: submitting ? 'not-allowed' : 'pointer',
              transition: 'opacity 0.2s',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
            onMouseEnter={(e) => !submitting && (e.target.style.opacity = '0.9')}
            onMouseLeave={(e) => !submitting && (e.target.style.opacity = '1')}
          >
            {submitting && <Loader size={18} style={{ animation: 'spin 1s linear infinite' }} />}
            {submitting ? 'Creating Account...' : 'Accept Invitation & Create Account'}
          </button>

          {/* Login Link */}
          <p style={{
            textAlign: 'center',
            color: '#6b7280',
            marginTop: '1rem',
            fontSize: '0.875rem'
          }}>
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => navigate('/login')}
              style={{
                background: 'none',
                border: 'none',
                color: '#667eea',
                cursor: 'pointer',
                fontWeight: '600',
                textDecoration: 'underline'
              }}
            >
              Sign In
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}
