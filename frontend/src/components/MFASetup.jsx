import React, { useState, useEffect } from 'react'
import { Loader, Copy, Eye, EyeOff, Check, X, AlertCircle, RefreshCw } from 'lucide-react'
import { useAuth, API_BASE_URL } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function MFASetup() {
  const { success, error: showError } = useToast()
  const [mfaEnabled, setMfaEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [setting, setSetting] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const [qrCode, setQrCode] = useState(null)
  const [secret, setSecret] = useState(null)
  const [recoveryCodesVisible, setRecoveryCodesVisible] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState([])
  const [verificationCode, setVerificationCode] = useState('')
  const [backupCodesDownloaded, setBackupCodesDownloaded] = useState(false)
  const [step, setStep] = useState('initial') // initial, setup, verify, complete

  useEffect(() => {
    fetchMFAStatus()
  }, [])

  const fetchMFAStatus = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/mfa/status`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        setMfaEnabled(data.enabled || false)
      }
    } catch (err) {
      console.error('Error fetching MFA status:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleStartMFASetup = async () => {
    try {
      setSetting(true)
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/mfa/setup`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        setSecret(data.secret)
        setQrCode(data.qr_code_url)
        setRecoveryCodes(data.recovery_codes || [])
        setStep('setup')
        setShowQR(true)
      } else {
        showError('Failed to start MFA setup')
      }
    } catch (err) {
      console.error('Error starting MFA setup:', err)
      showError('Error starting MFA setup. Please try again.')
    } finally {
      setSetting(false)
    }
  }

  const handleVerifyMFA = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      showError('Please enter a valid 6-digit code')
      return
    }

    try {
      setVerifying(true)
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/mfa/verify`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          code: verificationCode,
          secret: secret
        })
      })

      if (response.ok) {
        success('MFA setup successful!')
        setMfaEnabled(true)
        setStep('complete')
        resetMFASetup()
      } else {
        showError('Invalid verification code. Please try again.')
      }
    } catch (err) {
      console.error('Error verifying MFA:', err)
      showError('Error verifying MFA. Please try again.')
    } finally {
      setVerifying(false)
    }
  }

  const handleDisableMFA = async () => {
    if (!confirm('Are you sure you want to disable MFA? This will reduce your account security.')) {
      return
    }

    try {
      setSetting(true)
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/mfa/disable`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        success('MFA has been disabled')
        setMfaEnabled(false)
        resetMFASetup()
      } else {
        showError('Failed to disable MFA')
      }
    } catch (err) {
      console.error('Error disabling MFA:', err)
      showError('Error disabling MFA. Please try again.')
    } finally {
      setSetting(false)
    }
  }

  const handleDownloadRecoveryCodes = () => {
    const codesText = recoveryCodes.join('\n')
    const blob = new Blob([codesText], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'mfa-recovery-codes.txt'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    setBackupCodesDownloaded(true)
    success('Recovery codes downloaded')
  }

  const handleCopyCode = (code) => {
    navigator.clipboard.writeText(code)
    success('Code copied to clipboard')
  }

  const resetMFASetup = () => {
    setStep('initial')
    setShowQR(false)
    setSecret(null)
    setQrCode(null)
    setRecoveryCodes([])
    setVerificationCode('')
    setBackupCodesDownloaded(false)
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
      <h2 className="settings-title">Multi-Factor Authentication (MFA)</h2>

      {mfaEnabled && step === 'initial' && (
        <div style={{ padding: '1.5rem' }}>
          <div style={{
            padding: '1rem',
            backgroundColor: '#ecfdf5',
            border: '1px solid #86efac',
            borderRadius: '8px',
            marginBottom: '1.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <Check size={20} style={{ color: '#10b981' }} />
              <span style={{ fontWeight: 600, color: '#065f46' }}>MFA is enabled</span>
            </div>
            <p style={{ fontSize: '0.875rem', color: '#065f46', margin: 0 }}>
              Your account is protected with two-factor authentication
            </p>
          </div>

          <button
            onClick={handleDisableMFA}
            disabled={setting}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#ef4444',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: setting ? 'not-allowed' : 'pointer',
              fontSize: '0.875rem',
              fontWeight: 600,
              opacity: setting ? 0.6 : 1
            }}
          >
            {setting ? 'Disabling...' : 'Disable MFA'}
          </button>
        </div>
      )}

      {!mfaEnabled && step === 'initial' && (
        <div style={{ padding: '1.5rem' }}>
          <div style={{
            padding: '1rem',
            backgroundColor: '#fef3c7',
            border: '1px solid #fcd34d',
            borderRadius: '8px',
            marginBottom: '1.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <AlertCircle size={20} style={{ color: '#f59e0b' }} />
              <span style={{ fontWeight: 600, color: '#92400e' }}>MFA is not enabled</span>
            </div>
            <p style={{ fontSize: '0.875rem', color: '#92400e', margin: 0 }}>
              Enable two-factor authentication to secure your account
            </p>
          </div>

          <button
            onClick={handleStartMFASetup}
            disabled={setting}
            className="btn btn-primary"
            style={{ opacity: setting ? 0.6 : 1 }}
          >
            {setting ? 'Setting up...' : 'Enable MFA'}
          </button>
        </div>
      )}

      {step === 'setup' && (
        <div style={{ padding: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', fontWeight: 600 }}>Step 1: Scan QR Code</h3>
          <p style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>
            Use an authenticator app (Google Authenticator, Microsoft Authenticator, or Authy) to scan this QR code
          </p>

          {showQR && qrCode && (
            <div style={{
              padding: '1rem',
              backgroundColor: '#f3f4f6',
              borderRadius: '8px',
              textAlign: 'center',
              marginBottom: '1.5rem'
            }}>
              <img
                src={qrCode}
                alt="MFA QR Code"
                style={{
                  maxWidth: '250px',
                  width: '100%',
                  height: 'auto'
                }}
              />
            </div>
          )}

          {secret && (
            <div style={{ marginBottom: '1.5rem' }}>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                Or enter this code manually:
              </p>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.75rem',
                backgroundColor: '#f3f4f6',
                borderRadius: '6px',
                fontFamily: 'monospace',
                fontSize: '1rem',
                fontWeight: 600
              }}>
                <span style={{ flex: 1, wordBreak: 'break-all' }}>{secret}</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(secret)
                    success('Secret copied')
                  }}
                  style={{
                    padding: '0.5rem',
                    backgroundColor: 'white',
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                >
                  <Copy size={16} />
                </button>
              </div>
            </div>
          )}

          <h3 style={{ marginBottom: '1rem', marginTop: '2rem', fontSize: '1.1rem', fontWeight: 600 }}>Step 2: Enter Verification Code</h3>
          <p style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>
            Enter the 6-digit code from your authenticator app to verify
          </p>
          <input
            type="text"
            maxLength="6"
            placeholder="000000"
            value={verificationCode}
            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
            style={{
              width: '100%',
              padding: '0.75rem',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              fontSize: '1.5rem',
              letterSpacing: '0.3rem',
              textAlign: 'center',
              fontWeight: 600,
              marginBottom: '1.5rem'
            }}
          />

          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={handleVerifyMFA}
              disabled={verifying || verificationCode.length !== 6}
              className="btn btn-primary"
              style={{ flex: 1, opacity: verifying || verificationCode.length !== 6 ? 0.6 : 1 }}
            >
              {verifying ? 'Verifying...' : 'Verify & Enable MFA'}
            </button>
            <button
              onClick={resetMFASetup}
              className="btn btn-secondary"
              style={{ flex: 1 }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {step === 'complete' && recoveryCodes.length > 0 && (
        <div style={{ padding: '1.5rem' }}>
          <div style={{
            padding: '1rem',
            backgroundColor: '#ecfdf5',
            border: '1px solid #86efac',
            borderRadius: '8px',
            marginBottom: '1.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <Check size={20} style={{ color: '#10b981' }} />
              <span style={{ fontWeight: 600, color: '#065f46' }}>MFA has been enabled!</span>
            </div>
            <p style={{ fontSize: '0.875rem', color: '#065f46', margin: 0 }}>
              Save your recovery codes in a safe place
            </p>
          </div>

          <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', fontWeight: 600 }}>Recovery Codes</h3>
          <p style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>
            Save these codes in a safe place. Use them to access your account if you lose access to your authenticator
          </p>

          <div style={{
            padding: '1rem',
            backgroundColor: '#f3f4f6',
            borderRadius: '6px',
            marginBottom: '1.5rem',
            fontFamily: 'monospace',
            fontSize: '0.875rem'
          }}>
            {recoveryCodes.map((code, index) => (
              <div
                key={index}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.5rem',
                  borderBottom: index < recoveryCodes.length - 1 ? '1px solid var(--border)' : 'none'
                }}
              >
                <span>{code}</span>
                <button
                  onClick={() => handleCopyCode(code)}
                  style={{
                    padding: '0.25rem 0.5rem',
                    backgroundColor: 'white',
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.75rem'
                  }}
                >
                  <Copy size={12} />
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
            <button
              onClick={handleDownloadRecoveryCodes}
              style={{
                flex: 1,
                padding: '0.75rem 1rem',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600
              }}
            >
              Download Codes
            </button>
          </div>

          {backupCodesDownloaded ? (
            <button
              onClick={() => {
                setStep('initial')
                setRecoveryCodes([])
              }}
              style={{
                width: '100%',
                padding: '0.75rem 1rem',
                backgroundColor: '#6366f1',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600
              }}
            >
              Finish Setup
            </button>
          ) : (
            <div style={{
              padding: '1rem',
              backgroundColor: '#fee2e2',
              border: '1px solid #fca5a5',
              borderRadius: '6px',
              color: '#991b1b',
              fontSize: '0.875rem'
            }}>
              Please download your recovery codes before continuing
            </div>
          )}
        </div>
      )}
    </div>
  )
}
