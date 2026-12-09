import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

const API_BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  'https://api.medserd.com/api/v1'

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { setAuthSession } = useAuth()
  const [error, setError] = useState('')

  useEffect(() => {
    const token = searchParams.get('token')
    const oauthError = searchParams.get('error')

    if (oauthError || !token) {
      setError(oauthError || 'Authentication failed. Missing token.')
      return
    }

    let cancelled = false

    async function finishAuth() {
      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
        })

        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(data.message || 'Could not fetch user profile.')
        }

        const loggedInUser = data.user || data.data || data
        if (cancelled) return

        if (typeof setAuthSession === 'function') {
          setAuthSession({ user: loggedInUser, token })
        } else {
          localStorage.setItem('auth_token', token)
          localStorage.setItem('token', token)
        }

        const role = loggedInUser?.role || 'patient'
        navigate(`/${role}/dashboard`, { replace: true })
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to complete sign-in.')
        }
      }
    }

    finishAuth()
    return () => {
      cancelled = true
    }
  }, [searchParams, navigate, setAuthSession])

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl p-6 shadow border text-center space-y-4">
          <p className="text-sm font-bold text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/login', { replace: true })}
            className="px-4 py-2 rounded-full bg-cw-primary text-white text-xs font-bold"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <p className="text-sm font-semibold text-cw-heading">
        Completing sign-in…
      </p>
    </div>
  )
}