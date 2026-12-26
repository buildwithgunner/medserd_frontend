import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { TurnstileField } from '../../components/TurnstileField.jsx'

export default function VerifyOtpPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  // Pull email & role from navigation state, query string, or sessionStorage
  const email =
    location.state?.email ||
    searchParams.get('email') ||
    sessionStorage.getItem('pending_otp_email') ||
    ''

  const role =
    location.state?.role ||
    searchParams.get('role') ||
    sessionStorage.getItem('pending_otp_role') ||
    'patient'

  const turnstileRef = useRef(null)
  const [turnstileToken, setTurnstileToken] = useState(null)

  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(60)

  const inputRefs = useRef([])

  const hasTurnstileSiteKey = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY)

  const apiBase = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE ||
    'https://api.medserd.com/api/v1'
  ).replace(/\/+$/, '')

  const resetTurnstile = () => {
    setTurnstileToken(null)
    turnstileRef.current?.reset()
  }

  // Persist email/role in case user refreshes the page
  useEffect(() => {
    if (email) sessionStorage.setItem('pending_otp_email', email)
    if (role) sessionStorage.setItem('pending_otp_role', role)
  }, [email, role])

  // Focus first box on mount
  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  // Resend countdown timer
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const handleChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1)
    const next = [...otp]
    next[index] = digit
    setOtp(next)
    setError('')

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
    if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, 6)

    if (!pasted) return

    const next = ['', '', '', '', '', '']
    pasted.split('').forEach((char, idx) => {
      next[idx] = char
    })
    setOtp(next)
    setError('')

    const focusIndex = Math.min(pasted.length, 5)
    inputRefs.current[focusIndex]?.focus()
  }

  const handleVerify = async (e) => {
    e.preventDefault()
    if (busy) return

    const code = otp.join('')
    if (code.length !== 6) {
      setError('Please enter all 6 digits of your verification code.')
      return
    }

    if (!email) {
      setError('Missing email address. Please return to registration and try again.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const res = await fetch(`${apiBase}/auth/email/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email, code, otp: code }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(data?.message || 'Invalid or expired verification code.')
      }

      sessionStorage.removeItem('pending_otp_email')
      sessionStorage.removeItem('pending_otp_role')

      // If backend returns an auth token on verification, store it and enter dashboard
      const token = data?.token || data?.access_token
      const verifiedRole = data?.user?.role || role

      if (token) {
        localStorage.setItem('cw_token', token)
        window.location.href = `/${verifiedRole}/dashboard`
        return
      }

      setSuccess('Email verified! Redirecting to sign in…')
      setTimeout(() => {
        navigate('/login', { replace: true })
      }, 1200)
    } catch (err) {
      setError(err?.message || 'Verification failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const handleResend = async () => {
    if (resending || cooldown > 0 || !email) return

    if (hasTurnstileSiteKey && !turnstileToken) {
      setError('Please complete the CAPTCHA challenge before resending OTP.')
      return
    }

    setResending(true)
    setError('')
    setSuccess('')

    try {
      const res = await fetch(`${apiBase}/auth/email/resend-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email,
          turnstile_token: turnstileToken || undefined,
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const err = new Error(data?.message || 'Could not resend verification code.')
        err.status = res.status
        throw err
      }

      setOtp(['', '', '', '', '', ''])
      setCooldown(60)
      resetTurnstile()
      setSuccess(`A fresh 6-digit code was sent to ${email}.`)
      inputRefs.current[0]?.focus()
    } catch (err) {
      if (err?.status === 422 || hasTurnstileSiteKey) {
        resetTurnstile()
      }
      setError(err?.message || 'Failed to resend code.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-[#f0fdf9] via-[#f7fee7] to-[#dcfce7] flex items-center justify-center p-4">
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
              Verify Your Email
            </h1>

            <p className="text-xs text-cw-muted leading-relaxed">
              We sent a 6-digit verification code to{' '}
              <span className="font-bold text-cw-heading break-all">
                {email || 'your email address'}
              </span>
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

          {/* Success Alert */}
          {success && (
            <div
              role="status"
              className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 flex items-start gap-2"
            >
              <span aria-hidden="true" className="shrink-0">✅</span>
              <span className="leading-relaxed break-words">{success}</span>
            </div>
          )}

          {/* OTP Form */}
          <form onSubmit={handleVerify} className="space-y-5">
            <div
              className="grid grid-cols-6 gap-2"
              onPaste={handlePaste}
            >
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  aria-label={`Verification digit ${idx + 1}`}
                  className="w-full h-12 text-center text-lg font-extrabold rounded-xl border border-cw-border bg-white text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md hover:shadow-lg transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? 'Verifying…' : 'Verify Email & Continue →'}
            </button>
          </form>

          {/* Resend & Navigation */}
          <div className="text-center space-y-2.5 pt-4 border-t border-cw-border text-xs text-cw-muted">
            <div className="flex justify-center pb-1">
              <TurnstileField
                ref={turnstileRef}
                onTokenChange={setTurnstileToken}
                theme="light"
              />
            </div>

            <div>
              Didn&apos;t receive the code?{' '}
              <button
                type="button"
                onClick={handleResend}
                disabled={
                  resending ||
                  cooldown > 0 ||
                  !email ||
                  (hasTurnstileSiteKey && !turnstileToken)
                }
                className="font-bold text-cw-primary hover:underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed"
              >
                {resending
                  ? 'Sending…'
                  : cooldown > 0
                    ? `Resend in ${cooldown}s`
                    : 'Resend code'}
              </button>
            </div>

            <div className="flex items-center justify-center gap-4">
              <Link
                to="/login"
                className="text-cw-muted hover:text-cw-heading transition"
              >
                Back to Sign In
              </Link>
              <span>•</span>
              <Link
                to="/"
                className="text-cw-muted hover:text-cw-heading transition"
              >
                Homepage
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}