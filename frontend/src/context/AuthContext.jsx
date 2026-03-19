import React, { createContext, useContext, useState, useEffect } from 'react'

// API base URL - for production, update this to your backend URL
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    // Check if user is logged in (from localStorage)
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')

    if (token && userData) {
      try {
        setUser(JSON.parse(userData))
      } catch (e) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
      }
    }

    setLoading(false)
  }, [])

  const login = async (email, password) => {
    setLoading(true)
    setError(null)

    try {
      // Call backend login endpoint
      console.log('🔐 Attempting login for:', email)
      console.log('📍 API URL:', `${API_BASE_URL}/api/v1/auth/login`)

      const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      })

      console.log('📡 Login response status:', response.status)

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.error('❌ Login failed:', errorData)
        throw new Error(errorData.detail || 'Invalid credentials')
      }

      const data = await response.json()
      console.log('✅ Login successful, received data:', {
        user_id: data.user_id,
        email: data.email,
        role: data.role,
        has_access_token: !!data.access_token
      })

      const userData = {
        user_id: data.user_id,
        email: data.email,
        full_name: data.full_name,
        role: data.role,
        tenant_id: data.tenant_id,
        company_name: data.company_name
      }

      // Store token in localStorage
      console.log('💾 Storing token in localStorage...')
      localStorage.setItem('token', data.access_token)
      localStorage.setItem('user', JSON.stringify(userData))

      // Verify it was stored
      const storedToken = localStorage.getItem('token')
      console.log('🔍 Verification - Token stored:', !!storedToken, 'Length:', storedToken?.length)

      setUser(userData)
      console.log('✅ Auth context updated with user data')

      return userData
    } catch (err) {
      console.error('💥 Login error:', err.message)
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  const register = async (companyData) => {
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/register/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(companyData)
      })

      if (!response.ok) {
        throw new Error('Registration failed')
      }

      return await response.json()
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  const value = {
    user,
    loading,
    error,
    login,
    logout,
    register,
    isAuthenticated: !!user
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

export { API_BASE_URL }
