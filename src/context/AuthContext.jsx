import { createContext, useContext, useState, useEffect, useCallback } from 'react'

const AuthContext = createContext(null)

const API_BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  'https://api.medserd.com/api/v1'
const TOKEN_KEY = 'cw_token'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchCurrentUser = useCallback(async (token) => {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    })
    if (!res.ok) throw new Error('Failed to fetch authenticated user')
    const data = await res.json()
    return data.user || data
  }, [])

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) {
      setLoading(false)
      return
    }
    fetchCurrentUser(token)
      .then((u) => setUser(u))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false))
  }, [fetchCurrentUser])

  const setAuthSession = useCallback(({ user: sessionUser, token }) => {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token)
    }
    if (sessionUser) {
      setUser(sessionUser)
    }
    return sessionUser
  }, [])

  const loginWithToken = useCallback(
    async (token) => {
      if (!token) throw new Error('Missing authentication token')
      localStorage.setItem(TOKEN_KEY, token)
      const u = await fetchCurrentUser(token)
      setUser(u)
      return u
    },
    [fetchCurrentUser]
  )

  const login = async (email, password, turnstileToken) => {
    const payload = { email, password }
    if (turnstileToken) {
      payload.turnstile_token = turnstileToken
    }

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err = new Error(data.message || 'Invalid credentials')
      err.status = res.status
      err.requiresVerification = Boolean(data.requires_verification)
      err.email = data.email
      throw err
    }
    const token = data.token || data.access_token
    if (token) localStorage.setItem(TOKEN_KEY, token)
    setUser(data.user)
    return data.user
  }

  const register = async (payload) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const msg =
        data.message ||
        (data.errors ? Object.values(data.errors).flat().join(' ') : 'Registration failed')
      const err = new Error(msg)
      err.status = res.status
      throw err
    }

    // When OTP verification is required, no token is issued yet
    if (data.requires_verification) {
      return data
    }

    const token = data.token || data.access_token
    if (token) localStorage.setItem(TOKEN_KEY, token)
    setUser(data.user)
    return data.user
  }

  const logout = () => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) {
      fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      }).catch(() => {})
    }
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        setAuthSession,
        loginWithToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}