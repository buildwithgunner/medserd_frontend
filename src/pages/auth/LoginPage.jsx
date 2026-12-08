import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) {
      navigate(`/${user.role}/dashboard`, { replace: true })
    }
  }, [user, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return

    setBusy(true)
    setError('')

    try {
      const authenticatedUser = await login(email.trim(), password)

      if (!authenticatedUser) {
        throw new Error('Login failed. Please check your credentials.')
      }

      navigate(`/${authenticatedUser.role}/dashboard`, {
        replace: true,
      })
    } catch (err) {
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
                Care<span className="text-cw-primary">Well</span>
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
              <label
                htmlFor="login-password"
                className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
              >
                Password
              </label>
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

            {/* Submit */}
            <button
              type="submit"
              disabled={busy}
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