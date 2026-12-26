import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { TurnstileField } from '../../components/TurnstileField.jsx'

const PROGRESSIVE_THRESHOLD = 3
const FAILED_ATTEMPTS_KEY = 'medserd_login_failed_attempts'

function readStoredAttempts() {
  try {
    const raw = sessionStorage.getItem(FAILED_ATTEMPTS_KEY)
    const count = Number(raw)
    return Number.isFinite(count) && count > 0 ? count : 0
  } catch {
    return 0
  }
}

function writeStoredAttempts(count) {
  try {
    if (count <= 0) {
      sessionStorage.removeItem(FAILED_ATTEMPTS_KEY)
    } else {
      sessionStorage.setItem(FAILED_ATTEMPTS_KEY, String(count))
    }
  } catch {
    // Ignore storage errors
  }
}

export default function LoginPage() {
  const { user, login, loginWithToken } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [failedAttempts, setFailedAttempts] = useState(() => readStoredAttempts())
  const [turnstileToken, setTurnstileToken] = useState(null)
  const turnstileRef = useRef(null)

  const hasTurnstileSiteKey = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY)
  const requireTurnstile = hasTurnstileSiteKey && failedAttempts >= PROGRESSIVE_THRESHOLD

  const apiBase = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE ||
    'https://api.medserd.com/api/v1'
  ).replace(/\/+$/, '')

  const resetTurnstile = () => {
    setTurnstileToken(null)
    turnstileRef.current?.reset()
  }

  useEffect(() => {
    if (user) {
      writeStoredAttempts(0)
      navigate(`/${user.role}/dashboard`, { replace: true })
    }
  }, [user, navigate])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    const oauthError = params.get('error')

    if (oauthError) {
      setError(
        oauthError === 'missing_email'
          ? 'Google account did not provide an email address.'
          : 'Google sign-in failed. Please try again.'
      )
      window.history.replaceState({}, '', '/login')
      return
    }

    if (!token) return

    let active = true
    setBusy(true)
    setError('')
    window.history.replaceState({}, '', '/login')

    loginWithToken(token)
      .then(() => {
        if (active) {
          setFailedAttempts(0)
          writeStoredAttempts(0)
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err?.message || 'Google sign-in failed. Please try again.')
      })
      .finally(() => {
        if (active) setBusy(false)
      })

    return () => {
      active = false
    }
  }, [loginWithToken])

  const handleGoogleLogin = () => {
    if (busy) return
    window.location.href = `${apiBase}/auth/google/redirect`
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return

    if (requireTurnstile && !turnstileToken) {
      setError('Please complete the CAPTCHA challenge before signing in.')
      return
    }

    setBusy(true)
    setError('')

    try {
      // If AuthContext.login accepts an optional 3rd arg, pass turnstileToken;
      // otherwise backend can still read/ignore it safely until server-side check is added.
      const authenticatedUser = await login(
        email.trim(),
        password,
        requireTurnstile ? turnstileToken : undefined
      )

      if (!authenticatedUser) {
        throw new Error('Login failed. Please check your credentials.')
      }

      setFailedAttempts(0)
      writeStoredAttempts(0)
      resetTurnstile()

      navigate(`/${authenticatedUser.role}/dashboard`, {
        replace: true,
      })
    } catch (err) {
      if (err?.requiresVerification) {
        const targetEmail = err?.email || email.trim()
        if (targetEmail) {
          sessionStorage.setItem('pending_otp_email', targetEmail)
        }
        navigate('/verify-otp', {
          replace: true,
          state: { email: targetEmail },
        })
        return
      }

      const nextAttempts = failedAttempts + 1
      setFailedAttempts(nextAttempts)
      writeStoredAttempts(nextAttempts)

      if (requireTurnstile || nextAttempts >= PROGRESSIVE_THRESHOLD) {
        resetTurnstile()
      }

      setError(
        err?.message ||
          'Invalid email or password. Please verify your credentials.'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-[#f0fdf9] via-[#f7fee7] to-[#dcfce7] flex items-center justify-center p-4">
      {/* Card - fully fluid */}
      <div className="w-full max-w-sm sm:max-w-md bg-white rounded-2xl sm:rounded-3xl shadow-xl border border-cw-border overflow-hidden">
        <div className="p-5 sm:p-7 space-y-5 sm:space-y-6">
          {/* Brand Header */}
          <div className="text-center space-y-2">
            <Link to="/" className="inline-flex items-center justify-center gap-2.5 group">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-cw-primary flex items-center justify-center text-white shadow-sm transition group-hover:scale-105 shrink-0">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  <path d="M12 5v14" />
                  <path d="M5 12h14" />
                </svg>
              </div>
              <span className="text-lg sm:text-xl font-extrabold text-cw-heading">
                Med<span className="text-cw-primary">serd</span>
              </span>
            </Link>

            <h1 className="text-xl sm:text-2xl font-extrabold text-cw-heading tracking-tight">
              Welcome Back
            </h1>

            <p className="text-xs text-cw-muted">
              Sign in to your clinical home-visit account
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2"
            >
              <span aria-hidden="true" className="shrink-0">⚠️</span>
              <span className="leading-relaxed break-words">{error}</span>
            </div>
          )}

          {/* Google OAuth Button */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={busy}
              className="w-full py-3 px-4 rounded-full border border-cw-border bg-white text-sm font-bold text-cw-heading hover:bg-slate-50 shadow-sm transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-3"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-cw-border w-full" />
              <span className="bg-white px-3 text-[11px] font-bold uppercase tracking-wider text-cw-muted whitespace-nowrap">
                or sign in with email
              </span>
              <div className="border-t border-cw-border w-full" />
            </div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div className="min-w-0">
              <label
                htmlFor="login-email"
                className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
              >
                Email Address
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="w-full min-w-0 px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading placeholder:text-cw-light focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
              />
            </div>

            {/* Password */}
            <div className="min-w-0">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-cw-heading uppercase tracking-wider"
                >
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-cw-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative min-w-0">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-w-0 pl-4 pr-14 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading placeholder:text-cw-light focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-cw-muted hover:text-cw-heading transition"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {/* Progressive Turnstile Challenge (after 3 failed attempts) */}
            {requireTurnstile && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold text-cw-muted text-center">
                  Multiple failed sign-in attempts detected. Verify you&apos;re human:
                </p>
                <div className="flex justify-center">
                  <TurnstileField
                    ref={turnstileRef}
                    onTokenChange={setTurnstileToken}
                    theme="light"
                  />
                </div>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={busy || (requireTurnstile && !turnstileToken)}
              className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md hover:shadow-lg transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? 'Signing in…' : 'Sign In to Dashboard →'}
            </button>
          </form>

          {/* Footer Links */}
          <div className="text-center space-y-2.5 pt-4 border-t border-cw-border text-xs text-cw-muted">
            <div>
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-bold text-cw-primary hover:underline"
              >
                Create account
              </Link>
            </div>

            <div>
              <Link
                to="/"
                className="inline-flex items-center gap-1 text-cw-muted hover:text-cw-heading transition"
              >
                ← Back to Homepage
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}