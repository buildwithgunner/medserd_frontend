import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { HEALTHCARE_PROFESSIONS } from '../../utils/professions.js'
import { TurnstileField } from '../../components/TurnstileField.jsx'

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  'https://api.medserd.com/api/v1'
).replace(/\/+$/, '')

async function postAuth(path, body) {
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    })
  } catch (networkErr) {
    throw new Error(networkErr?.message || 'Unable to reach server. Please check your connection.')
  }

  const rawText = await res.text().catch(() => '')
  let data = {}
  if (rawText) {
    try {
      data = JSON.parse(rawText)
    } catch {
      data = {}
    }
  }

  if (!res.ok) {
    const firstFieldError = data.errors
      ? Object.values(data.errors).flat()[0]
      : null
    const err = new Error(firstFieldError || data.message || `Registration failed (${res.status}).`)
    err.status = res.status
    throw err
  }
  return data
}

const PROFESSION_OPTIONS = [...HEALTHCARE_PROFESSIONS, 'Other']

export default function RegisterPage() {
  const { user, setAuthSession } = useAuth()
  const navigate = useNavigate()

  const registerTurnstileRef = useRef(null)
  const resendTurnstileRef = useRef(null)
  const [registerTurnstileToken, setRegisterTurnstileToken] = useState(null)
  const [resendTurnstileToken, setResendTurnstileToken] = useState(null)

  const [step, setStep] = useState('form') // 'form' | 'otp'
  const [role, setRole] = useState('patient')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')

  // Professional-only fields
  const [profession, setProfession] = useState(HEALTHCARE_PROFESSIONS[0])
  const [customProfession, setCustomProfession] = useState('')
  const [specialization, setSpecialization] = useState('')
  const [licenseNumber, setLicenseNumber] = useState('')
  const [experienceYears, setExperienceYears] = useState('')
  const [hourlyRate, setHourlyRate] = useState('')
  const [bio, setBio] = useState('')

  const [otpCode, setOtpCode] = useState('')
  const [cooldown, setCooldown] = useState(60)
  const [resending, setResending] = useState(false)
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const hasTurnstileSiteKey = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY)

  const resetRegisterTurnstile = () => {
    setRegisterTurnstileToken(null)
    registerTurnstileRef.current?.reset()
  }

  const resetResendTurnstile = () => {
    setResendTurnstileToken(null)
    resendTurnstileRef.current?.reset()
  }

  useEffect(() => {
    if (user && step === 'form') {
      navigate(`/${user.role}/dashboard`, { replace: true })
    }
  }, [user, step, navigate])

  useEffect(() => {
    if (step !== 'otp' || cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [step, cooldown])

  const completeLogin = (authData) => {
    const loggedInUser = authData.user
    const token = authData.access_token || authData.token

    if (typeof setAuthSession === 'function') {
      setAuthSession({ user: loggedInUser, token })
    } else if (token) {
      localStorage.setItem('cw_token', token)
    }

    navigate(`/${loggedInUser?.role || role}/dashboard`, { replace: true })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== passwordConfirm) {
      setError('Passwords do not match. Please re-enter.')
      return
    }

    const resolvedProfession =
      profession === 'Other' ? customProfession.trim() : profession.trim()

    if (role === 'professional' && !resolvedProfession) {
      setError('Please enter your healthcare profession.')
      return
    }

    if (hasTurnstileSiteKey && !registerTurnstileToken) {
      setError('Please complete the CAPTCHA challenge.')
      return
    }

    setBusy(true)
    setError('')
    setInfo('')

    try {
      const normalizedEmail = email.trim().toLowerCase()
      const payload =
        role === 'patient'
          ? {
              name: name.trim(),
              email: normalizedEmail,
              password,
              password_confirmation: passwordConfirm,
              phone: phone.trim() || undefined,
              role: 'patient',
              turnstile_token: registerTurnstileToken || undefined,
            }
          : {
              name: name.trim(),
              email: normalizedEmail,
              password,
              password_confirmation: passwordConfirm,
              phone: phone.trim() || undefined,
              profession: resolvedProfession,
              specialization: specialization.trim() || resolvedProfession,
              license_number: licenseNumber.trim() || undefined,
              experience_years: experienceYears
                ? Number(experienceYears)
                : undefined,
              hourly_rate: hourlyRate ? Number(hourlyRate) : undefined,
              bio: bio.trim() || undefined,
              role: 'professional',
              turnstile_token: registerTurnstileToken || undefined,
            }

      const data = await postAuth('/auth/register', payload)

      if (data.requires_verification !== false) {
        setEmail(normalizedEmail)
        setOtpCode('')
        setCooldown(60)
        resetResendTurnstile()
        setInfo(
          data.message ||
            `We sent a 6-digit verification code to ${normalizedEmail}.`
        )
        setStep('otp')
      } else {
        completeLogin(data)
      }
    } catch (err) {
      if (err?.status === 422 || hasTurnstileSiteKey) {
        resetRegisterTurnstile()
      }
      setError(
        err.message || 'Registration failed. Please check your form details.'
      )
    } finally {
      setBusy(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Please enter the 6-digit OTP code sent to your email.')
      return
    }

    setBusy(true)
    try {
      const data = await postAuth('/auth/email/verify-otp', {
        email: email.trim().toLowerCase(),
        code: otpCode.trim(),
      })
      completeLogin(data)
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code.')
    } finally {
      setBusy(false)
    }
  }

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return
    if (hasTurnstileSiteKey && !resendTurnstileToken) {
      setError('Please complete the CAPTCHA challenge before resending OTP.')
      return
    }

    setError('')
    setInfo('')
    setResending(true)
    try {
      const data = await postAuth('/auth/email/resend-otp', {
        email: email.trim().toLowerCase(),
        turnstile_token: resendTurnstileToken || undefined,
      })
      setInfo(data.message || 'A new verification code has been sent.')
      setCooldown(60)
      resetResendTurnstile()
    } catch (err) {
      if (err?.status === 422 || hasTurnstileSiteKey) {
        resetResendTurnstile()
      }
      setError(err.message || 'Could not resend verification code.')
    } finally {
      setResending(false)
    }
  }

  const handleSocialAuth = (provider) => {
    const redirectUrl = `${API_BASE}/auth/${provider}/redirect?role=${encodeURIComponent(
      role
    )}`
    window.location.href = redirectUrl
  }

  if (user && step === 'form') {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0fdf9] to-[#dcfce7] flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-lg bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-cw-border space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-cw-primary flex items-center justify-center text-white shadow-sm transition group-hover:scale-105">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
            </div>
            <span className="text-xl font-extrabold text-cw-heading">
              Med<span className="text-cw-primary">serd</span>
            </span>
          </Link>
          <h2 className="text-2xl font-extrabold text-cw-heading tracking-tight">
            {step === 'otp' ? 'Verify Your Email' : 'Create Account'}
          </h2>
          <p className="text-xs text-cw-muted">
            {step === 'otp'
              ? `Enter the 6-digit code sent to ${email}`
              : 'Join Medserd Health to book or provide home clinical visits'}
          </p>
        </div>

        {/* Info / Error Alerts */}
        {info && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-start gap-2">
            <span>✉️</span>
            <span className="leading-relaxed">{info}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2">
            <span>⚠️</span>
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {step === 'otp' ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                6-Digit Verification Code *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-center text-lg font-extrabold tracking-[0.35em] text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md hover:shadow-lg transition transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? 'Verifying code…' : 'Verify Email & Continue →'}
            </button>

            <div className="flex justify-center pt-1">
              <TurnstileField
                ref={resendTurnstileRef}
                onTokenChange={setResendTurnstileToken}
                theme="light"
              />
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('form')
                  setError('')
                  setInfo('')
                  resetRegisterTurnstile()
                }}
                className="font-semibold text-cw-muted hover:text-cw-heading transition"
              >
                ← Edit registration details
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={cooldown > 0 || resending || (hasTurnstileSiteKey && !resendTurnstileToken)}
                className="font-bold text-cw-primary disabled:text-cw-muted hover:underline disabled:no-underline"
              >
                {cooldown > 0
                  ? `Resend OTP in ${cooldown}s`
                  : resending
                  ? 'Sending…'
                  : 'Resend OTP'}
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Role Toggle Switch */}
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-cw-bg-page border border-cw-border gap-1">
              <button
                type="button"
                onClick={() => setRole('patient')}
                className={`py-2.5 rounded-xl text-xs font-bold transition ${
                  role === 'patient'
                    ? 'bg-cw-primary text-white shadow-xs'
                    : 'text-cw-muted hover:text-cw-heading'
                }`}
              >
                👤 Patient / Family
              </button>
              <button
                type="button"
                onClick={() => setRole('professional')}
                className={`py-2.5 rounded-xl text-xs font-bold transition ${
                  role === 'professional'
                    ? 'bg-cw-dark-green text-white shadow-xs'
                    : 'text-cw-muted hover:text-cw-heading'
                }`}
              >
                🩺 Medical Clinician
              </button>
            </div>

            {/* Social Login Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleSocialAuth('google')}
                className="w-full py-2.5 px-4 rounded-xl border border-cw-border bg-white hover:bg-cw-bg-page text-xs font-bold text-cw-heading flex items-center justify-center gap-2 transition"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.21v3.1C3.18 21.3 7.26 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.29V6.61H1.21A11.98 11.98 0 0 0 0 12c0 1.93.46 3.76 1.21 5.39l4.06-3.1Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.26 0 3.18 2.7 1.21 6.61l4.06 3.1c.95-2.85 3.6-4.96 6.73-4.96Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={() => handleSocialAuth('apple')}
                className="w-full py-2.5 px-4 rounded-xl border border-cw-border bg-white hover:bg-cw-bg-page text-xs font-bold text-cw-heading flex items-center justify-center gap-2 transition"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                </svg>
                <span>Continue with Apple</span>
              </button>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-cw-border" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-cw-muted">
                or register with email
              </span>
              <div className="h-px flex-1 bg-cw-border" />
            </div>

            {/* Registration Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amara Adeyemi"
                  className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
                />
              </div>

              {/* ── Professional-only fields ── */}
              {role === 'professional' && (
                <div className="space-y-4 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    Clinician Profile Details
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                        Profession *
                      </label>
                      <select
                        required
                        value={profession}
                        onChange={(e) => setProfession(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                      >
                        {PROFESSION_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {profession === 'Other' && (
                        <input
                          type="text"
                          required
                          value={customProfession}
                          onChange={(e) => setCustomProfession(e.target.value)}
                          placeholder="Enter your profession (e.g. Chiropractor)"
                          className="mt-2 w-full px-4 py-2.5 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                        Specialization / Focus Area
                      </label>
                      <input
                        type="text"
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        placeholder="e.g. Critical Care, Pediatrics, Wound Care"
                        className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                        License / Registration Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                        placeholder="e.g. MDCN/RN/12345"
                        className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                        Years of Experience
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="60"
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        placeholder="e.g. 8"
                        className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                      Preferred Hourly Rate (₦)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(e.target.value)}
                      placeholder="e.g. 15000"
                      className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                    />
                    <p className="mt-1 text-[11px] text-cw-muted">
                      You can update this later in your profile.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                      Short Bio / Introduction
                    </label>
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Briefly describe your experience, approach to care, and the types of home visits you offer…"
                      className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 resize-none"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
                  />
                </div>
              </div>

              <div className="flex justify-center pt-1">
                <TurnstileField
                  ref={registerTurnstileRef}
                  onTokenChange={setRegisterTurnstileToken}
                  theme="light"
                />
              </div>

              <button
                type="submit"
                disabled={busy || (hasTurnstileSiteKey && !registerTurnstileToken)}
                className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md hover:shadow-lg transition transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {busy
                  ? 'Sending OTP…'
                  : `Register as ${role === 'patient' ? 'Patient' : 'Clinician'} →`}
              </button>
            </form>
          </>
        )}

        {/* Switch to Login or Home */}
        <div className="text-center space-y-1.5 pt-2 text-xs text-cw-muted">
          <div>
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-cw-primary hover:underline">
              Sign in
            </Link>
          </div>
          <div>
            <Link to="/" className="text-cw-muted hover:text-cw-heading transition">
              ← Back to Homepage
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}