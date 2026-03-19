import React from 'react'
import { Check, AlertCircle, AlertTriangle, Info, X } from 'lucide-react'
import { useToast } from '../context/ToastContext'

export function ToastContainer() {
  const { toasts, removeToast } = useToast()

  const getToastStyles = (type) => {
    const styles = {
      success: {
        bg: '#dcfce7',
        border: '#bbf7d0',
        text: '#166534',
        icon: <Check size={20} style={{ color: '#16a34a' }} />
      },
      error: {
        bg: '#fee2e2',
        border: '#fecaca',
        text: '#7f1d1d',
        icon: <AlertCircle size={20} style={{ color: '#dc2626' }} />
      },
      warning: {
        bg: '#fef3c7',
        border: '#fde68a',
        text: '#92400e',
        icon: <AlertTriangle size={20} style={{ color: '#ea580c' }} />
      },
      info: {
        bg: '#dbeafe',
        border: '#bfdbfe',
        text: '#1e40af',
        icon: <Info size={20} style={{ color: '#2563eb' }} />
      }
    }
    return styles[type] || styles.info
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        zIndex: 9999,
        maxWidth: '400px'
      }}
    >
      {toasts.map((toast) => {
        const styles = getToastStyles(toast.type)
        return (
          <div
            key={toast.id}
            style={{
              backgroundColor: styles.bg,
              borderColor: styles.border,
              borderWidth: '1px',
              color: styles.text,
              marginBottom: '10px',
              padding: '16px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
              animation: 'slideIn 0.3s ease-out'
            }}
          >
            {styles.icon}
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: '14px', fontWeight: '500' }}>
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <X size={16} style={{ color: 'inherit' }} />
            </button>
          </div>
        )
      })}
      <style>{`
        @keyframes slideIn {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  )
}

export default ToastContainer
