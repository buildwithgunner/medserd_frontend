import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

export default function RegisterPage() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState('patient')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [profession, setProfession] = useState('General Physician')
  const [specialization, setSpecialization] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // If already authenticated, redirect straight to their role dashboard
  if (user) {
    navigate(`/${user.role}/dashboard`, { replace: true })
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== passwordConfirm) {
      setError('Passwords do not match. Please re-enter.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const payload = role === 'patient'
        ? {
            name: name.trim(),
            email: email.trim(),
            password,
            password_confirmation: passwordConfirm,
            phone: phone.trim() || undefined,
            role: 'patient',
          }
        : {
            name: name.trim(),
            email: email.trim(),
            password,
            password_confirmation: passwordConfirm,
            phone: phone.trim() || undefined,
            profession: profession.trim(),
            specialization: specialization.trim() || profession,
            role: 'professional',
          }

      const u = await register(payload)
      navigate(`/${u.role}/dashboard`, { replace: true })
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your form details.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0fdf9] to-[#dcfce7] flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-lg bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-cw-border space-y-6">

        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-cw-primary flex items-center justify-center text-white shadow-sm transition group-hover:scale-105">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                <path d="M12 5v14" /><path d="M5 12h14" />
              </svg>
            </div>
            <span className="text-xl font-extrabold text-cw-heading">
              Care<span className="text-cw-primary">Well</span>
            </span>
          </Link>
          <h2 className="text-2xl font-extrabold text-cw-heading tracking-tight">Create Account</h2>
          <p className="text-xs text-cw-muted">Join CareWell Health to book home clinical visits</p>
        </div>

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

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2">
            <span>⚠️</span>
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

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
              onChange={e => setName(e.target.value)}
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
              onChange={e => setEmail(e.target.value)}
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
              onChange={e => setPhone(e.target.value)}
              placeholder="+234 800 000 0000"
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
            />
          </div>

          {role === 'professional' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                  Profession *
                </label>
                <select
                  value={profession}
                  onChange={e => setProfession(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                >
                  <option value="General Physician">General Physician</option>
                  <option value="Registered Nurse">Registered Nurse</option>
                  <option value="Physiotherapist">Physiotherapist</option>
                  <option value="Pediatrician">Pediatrician</option>
                  <option value="Cardiologist">Cardiologist</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                  Specialization
                </label>
                <input
                  type="text"
                  value={specialization}
                  onChange={e => setSpecialization(e.target.value)}
                  placeholder="e.g. Critical Care Nursing"
                  className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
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
                onChange={e => setPassword(e.target.value)}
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
                onChange={e => setPasswordConfirm(e.target.value)}
                placeholder="Repeat password"
                className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md hover:shadow-lg transition transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {busy ? 'Creating account…' : `Register as ${role === 'patient' ? 'Patient' : 'Clinician'} →`}
          </button>
        </form>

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
