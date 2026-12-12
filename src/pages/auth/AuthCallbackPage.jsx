import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { loginWithToken } = useAuth()
  const [error, setError] = useState('')
  const ranRef = useRef(false)

  useEffect(() => {
    if (ranRef.current) return
    ranRef.current = true

    const token = searchParams.get('token')
    const oauthError = searchParams.get('error')

    if (oauthError || !token) {
      setError(oauthError || 'Authentication failed. Missing token.')
      return
    }

    let cancelled = false

    loginWithToken(token)
      .then((loggedInUser) => {
        if (cancelled) return
        const role = loggedInUser?.role || 'patient'
        navigate(`/${role}/dashboard`, { replace: true })
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Failed to complete sign-in.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [searchParams, navigate, loginWithToken])

  if (error) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-[#f0fdf9] via-[#f7fee7] to-[#dcfce7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl p-6 shadow-xl border border-cw-border text-center space-y-4">
          <p className="text-sm font-bold text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/login', { replace: true })}
            className="px-4 py-2 rounded-full bg-cw-primary text-white text-xs font-bold hover:bg-cw-primary-hover transition"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#f0fdf9] via-[#f7fee7] to-[#dcfce7] flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-cw-border p-6 text-center space-y-3">
        <div className="w-8 h-8 mx-auto rounded-full border-2 border-cw-primary border-t-transparent animate-spin" />
        <p className="text-sm font-bold text-cw-heading">
          Completing sign-in…
        </p>
        <p className="text-xs text-cw-muted">
          Please wait while we prepare your dashboard.
        </p>
      </div>
    </div>
  )
}