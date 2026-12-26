import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { API_BASE } from '../../services/api.js'
import { TurnstileField } from '../../components/TurnstileField.jsx'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const urlToken = searchParams.get('token') || searchParams.get('code') || ''
  const urlEmail = searchParams.get('email') || ''

  const [mode, setMode] = useState(urlToken ? 'reset' : 'request')
  const [email, setEmail] = useState(urlEmail)
  const [token, setToken] = useState(urlToken)
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const turnstileRef = useRef(null)
  const [turnstileToken, setTurnstileToken] = useState(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const redirectTimerRef = useRef(null)

  const hasTurnstileSiteKey = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY)
  const apiRoot = useMemo(() => API_BASE.replace(/\/+$/, ''), [])

  const resetTurnstile = () => {
    setTurnstileToken(null)
    turnstileRef.current?.reset()
  }

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current)
      }
    }
  }, [])

  const handleRequestLink = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')

    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }

    if (hasTurnstileSiteKey && !turnstileToken) {
      setError('Please complete the CAPTCHA challenge.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${apiRoot}/auth/forgot-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          turnstile_token: turnstileToken || undefined,
        }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (res.status === 422 || hasTurnstileSiteKey) {
          resetTurnstile()
        }
        setError(
          data?.errors?.email?.[0] ||
            data?.message ||
            'Could not send reset code.'
        )
        return
      }

      resetTurnstile()
      setMessage(
        data?.message ||
          'If an account exists for that email, a password reset code has been sent.'
      )
    } catch {
      if (hasTurnstileSiteKey) {
        resetTurnstile()
      }
      setError('Network error while requesting password reset.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')

    const cleanCode = token.trim()

    if (!email.trim() || !cleanCode) {
      setError('Email and reset code are required.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== passwordConfirmation) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${apiRoot}/auth/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          code: cleanCode,
          token: cleanCode,
          password,
          password_confirmation: passwordConfirmation,
        }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(
          data?.errors?.code?.[0] ||
            data?.errors?.token?.[0] ||
            data?.errors?.email?.[0] ||
            data?.errors?.password?.[0] ||
            data?.message ||
            'Could not reset password.'
        )
        return
      }

      setPassword('')
      setPasswordConfirmation('')
      setMessage(
        data?.message || 'Password reset successful. Redirecting to sign in…'
      )

      redirectTimerRef.current = setTimeout(() => {
        navigate('/login', { replace: true })
      }, 1200)
    } catch {
      setError('Network error while resetting password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-white border border-cw-border p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-cw-primary">
            Account Recovery
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-cw-heading">
            {mode === 'request' ? 'Forgot Password' : 'Reset Password'}
          </h1>
          <p className="mt-1 text-sm text-cw-muted">
            {mode === 'request'
              ? 'Enter your account email and we will send a reset code.'
              : 'Enter your reset code and choose a new password.'}
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            {message}
          </div>
        )}

        {mode === 'request' ? (
          <form onSubmit={handleRequestLink} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-cw-heading mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-cw-border px-4 py-3 text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
              />
            </div>

            <div className="flex justify-center pt-1">
              <TurnstileField
                ref={turnstileRef}
                onTokenChange={setTurnstileToken}
                theme="light"
              />
            </div>

            <button
              type="submit"
              disabled={loading || (hasTurnstileSiteKey && !turnstileToken)}
              className="w-full rounded-full bg-cw-primary py-3.5 text-sm font-bold text-white hover:bg-cw-primary-hover transition disabled:opacity-60"
            >
              {loading ? 'Sending Code…' : 'Send Reset Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-cw-heading mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-cw-border px-4 py-3 text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-cw-heading mb-1.5">
                Reset Code (OTP)
              </label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste code from email"
                className="w-full rounded-xl border border-cw-border px-4 py-3 text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-cw-heading mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl border border-cw-border pl-4 pr-14 py-3 text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-cw-muted hover:text-cw-heading transition"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-cw-heading mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full rounded-xl border border-cw-border pl-4 pr-14 py-3 text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-cw-muted hover:text-cw-heading transition"
                >
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-cw-primary py-3.5 text-sm font-bold text-white hover:bg-cw-primary-hover transition disabled:opacity-60"
            >
              {loading ? 'Resetting…' : 'Reset Password'}
            </button>
          </form>
        )}

        <div className="flex items-center justify-between text-xs font-semibold pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setError('')
              setMessage('')
              resetTurnstile()
              setMode((m) => (m === 'request' ? 'reset' : 'request'))
            }}
            className="text-cw-primary hover:underline"
          >
            {mode === 'request' ? 'Have a reset code?' : 'Request new code'}
          </button>

          <Link to="/login" className="text-slate-600 hover:text-slate-900">
            ← Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  )
}