import React, { useEffect, useRef, useState } from 'react'

const API_BASE =
  (typeof globalThis !== 'undefined' &&
    globalThis.process &&
    globalThis.process.env &&
    globalThis.process.env.VITE_API_BASE) ||
  'https://api.medserd.com/api/v1'

const PRIORITY_HUB_CITIES = {
  Nigeria: 'Abuja',
  'United Kingdom': 'London',
  'United States': 'New York',
  Canada: 'Toronto',
  'United Arab Emirates': 'Dubai',
  Singapore: 'Singapore',
  Kenya: 'Nairobi',
  'South Africa': 'Johannesburg',
  Germany: 'Berlin',
  Australia: 'Sydney',
  France: 'Paris',
  Ghana: 'Accra',
  India: 'Mumbai',
}

const FALLBACK_LOCATIONS = [
  { country: 'Nigeria', cities: ['Abuja', 'Lagos', 'Port Harcourt', 'Kano', 'Ibadan'] },
  { country: 'United Kingdom', cities: ['London', 'Manchester', 'Birmingham', 'Edinburgh'] },
  { country: 'United States', cities: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Miami'] },
  { country: 'Canada', cities: ['Toronto', 'Vancouver', 'Montreal', 'Calgary'] },
  { country: 'United Arab Emirates', cities: ['Dubai', 'Abu Dhabi', 'Sharjah'] },
  { country: 'Singapore', cities: ['Singapore'] },
  { country: 'Kenya', cities: ['Nairobi', 'Mombasa', 'Kisumu'] },
]

const FALLBACK_SERVICES = [
  {
    id: 1,
    title: 'General Consultation',
    desc: 'In-home doctor visit, physical exam, diagnosis & prescription.',
    duration: '45 mins',
    image:
      'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 2,
    title: 'Skilled Home Nursing',
    desc: 'Sterile wound dressing, IV infusions, injections & vital checks.',
    duration: '60 mins',
    image:
      'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 3,
    title: 'Physiotherapy',
    desc: 'Targeted mobility rehab & recovery sessions in your living space.',
    duration: '60 mins',
    image:
      'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 4,
    title: 'Pediatric Care',
    desc: 'Calm, thorough home visits for infants, children & acute fevers.',
    duration: '45 mins',
    image:
      'https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 5,
    title: 'Lab & Diagnostics',
    desc: 'At-home blood draws, vitals screening & sample collection.',
    duration: '25 mins',
    image:
      'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 6,
    title: 'Geriatric Care',
    desc: 'Dedicated senior health monitoring, medication & comfort support.',
    duration: '60 mins',
    image:
      'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=900&q=80',
  },
]

const CARE_PILLARS = [
  {
    badge: 'Rapid Response',
    title: '45–75 Min Average Dispatch',
    desc: 'Smart hub routing connects you with nearby home-care teams without hospital waiting rooms.',
    image:
      'https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&w=900&q=80',
  },
  {
    badge: 'Hospital-Grade Kits',
    title: 'Portable Diagnostics & Sterile Supplies',
    desc: 'Clinicians arrive equipped with single-use sterile packs, point-of-care checks, and digital notes.',
    image:
      'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=900&q=80',
  },
  {
    badge: '24/7 Coordination',
    title: 'Round-the-Clock Care Desk',
    desc: 'Day or night, our dispatch and follow-up flow keeps families informed from request to recovery.',
    image:
      'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=900&q=80',
  },
]

function pickRepresentativeCity(countryName, cities = []) {
  if (!Array.isArray(cities) || cities.length === 0) return ''
  const preferred = PRIORITY_HUB_CITIES[countryName]
  if (preferred) {
    const match = cities.find(
      (c) => String(c).toLowerCase() === preferred.toLowerCase()
    )
    if (match) return match
  }
  return cities[0]
}

function sanitizeErrorMessage(
  rawMessage,
  fallback = 'Unable to complete your request right now. Please try again.'
) {
  if (!rawMessage || typeof rawMessage !== 'string') return fallback
  const trimmed = rawMessage.trim()
  const looksTechnical =
    /sqlstate|select\s+|insert\s+|update\s+|delete\s+|exception|stack trace|vendor\/|Illuminate\\|PDOException|Column\s+'.+'\s+cannot be null|Undefined\s+(array key|variable|property)/i.test(
      trimmed
    )
  if (looksTechnical || trimmed.length > 180) {
    return fallback
  }
  return trimmed
}

/* ── Custom Cursor ── */
function CustomCursor() {
  const dotRef = useRef(null)
  const ringRef = useRef(null)
  const [hovering, setHovering] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const isTouch = window.matchMedia('(pointer: coarse)').matches
    if (isTouch) return

    let mouseX = -100
    let mouseY = -100
    let ringX = -100
    let ringY = -100
    let rafId

    const onMove = (e) => {
      mouseX = e.clientX
      mouseY = e.clientY
      setVisible(true)
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`
      }
      const target = e.target
      const interactive =
        target &&
        typeof target.closest === 'function' &&
        target.closest('a, button, select, input, textarea, [data-magnetic]')
      setHovering(Boolean(interactive))
    }

    const onLeave = () => setVisible(false)

    const tick = () => {
      ringX += (mouseX - ringX) * 0.16
      ringY += (mouseY - ringY) * 0.16
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${
          hovering ? 1.55 : 1
        })`
      }
      rafId = window.requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      window.cancelAnimationFrame(rafId)
    }
  }, [hovering])

  if (!visible) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-[90] hidden md:block">
      <div
        ref={ringRef}
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
        className={`fixed top-0 left-0 w-9 h-9 rounded-full border transition-colors duration-200 ${
          hovering
            ? 'border-emerald-500 bg-emerald-500/10'
            : 'border-emerald-600/45 bg-transparent'
        }`}
      />
      <div
        ref={dotRef}
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
        className="fixed top-0 left-0 w-2 h-2 rounded-full bg-emerald-600"
      />
    </div>
  )
}

/* ── Magnetic Button ── */
function MagneticButton({ children, className = '', strength = 0.28, onClick, type = 'button' }) {
  const btnRef = useRef(null)
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const handleMouseMove = (e) => {
    const el = btnRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const deltaX = (e.clientX - centerX) * strength
    const deltaY = (e.clientY - centerY) * strength
    setOffset({ x: Number(deltaX.toFixed(1)), y: Number(deltaY.toFixed(1)) })
  }

  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 })
  }

  return (
    <button
      ref={btnRef}
      type={type}
      data-magnetic="true"
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      {children}
    </button>
  )
}

/* ── Scroll Reveal ── */
function Reveal({ children, delay = 0, className = '' }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setShown(true)
          observer.disconnect()
        }
      },
      { threshold: 0.12 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  )
}

/* ── 3D Tilt Card ── */
function TiltCard({ children, className = '' }) {
  const cardRef = useRef(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 })

  const onMove = (e) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({
      rx: Number((-y * 8).toFixed(2)),
      ry: Number((x * 8).toFixed(2)),
    })
  }

  const onLeave = () => setTilt({ rx: 0, ry: 0 })

  return (
    <div
      ref={cardRef}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
      }}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      {children}
    </div>
  )
}

export default function HomePage() {
  const [services, setServices] = useState(FALLBACK_SERVICES)
  const [loadingServices, setLoadingServices] = useState(true)

  // Frost nav & scroll state
  const [scrolled, setScrolled] = useState(false)
  const [openMenu, setOpenMenu] = useState(null) // 'services' | null

  // Countries & cities from API
  const [locations, setLocations] = useState(FALLBACK_LOCATIONS)
  const [country, setCountry] = useState(FALLBACK_LOCATIONS[0].country)
  const [city, setCity] = useState(FALLBACK_LOCATIONS[0].cities[0])
  const [careNeeded, setCareNeeded] = useState(FALLBACK_SERVICES[0].title)

  // Dispatch modal state
  const [dispatchOpen, setDispatchOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [form, setForm] = useState({
    patient_name: '',
    phone: '',
    address: '',
    notes: '',
  })

  useEffect(() => {
    document.documentElement.style.scrollBehavior = 'smooth'
    const onScroll = () => setScrolled(window.scrollY > 24)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.documentElement.style.scrollBehavior = ''
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  // Fetch countries & cities
  useEffect(() => {
    fetch('https://countriesnow.space/api/v0.1/countries')
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length > 0) {
          const clean = res.data
            .filter((item) => item.country && Array.isArray(item.cities) && item.cities.length > 0)
            .sort((a, b) => a.country.localeCompare(b.country))

          if (clean.length > 0) {
            setLocations(clean)
            const defaultCountry = clean.find((c) => c.country === 'Nigeria') || clean[0]
            setCountry(defaultCountry.country)
            setCity(pickRepresentativeCity(defaultCountry.country, defaultCountry.cities))
          }
        }
      })
      .catch(() => {})
  }, [])

  // Fetch services from Laravel API
  useEffect(() => {
    fetch(`${API_BASE}/services`, { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length > 0) {
          const list = res.data.map((s, i) => ({
            id: s.id || i,
            title: s.name || s.title,
            desc: s.description || s.desc || 'Licensed in-home healthcare service.',
            duration: s.duration ? `${s.duration} mins` : '45 mins',
            image: s.image || FALLBACK_SERVICES[i % FALLBACK_SERVICES.length].image,
          }))
          setServices(list)
          setCareNeeded(list[0].title)
        }
      })
      .catch(() => {})
      .finally(() => setLoadingServices(false))
  }, [])

  const activeCountryObj = locations.find((l) => l.country === country) || locations[0]
  const cityList = activeCountryObj?.cities || []

  const onCountryChange = (nextCountry) => {
    setCountry(nextCountry)
    const found = locations.find((l) => l.country === nextCountry)
    setCity(pickRepresentativeCity(nextCountry, found?.cities || []))
  }

  const openDispatch = (serviceTitle) => {
    if (serviceTitle) setCareNeeded(serviceTitle)
    setFeedback(null)
    setDispatchOpen(true)
  }

  const handleDispatch = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setFeedback(null)

    try {
      const res = await fetch(`${API_BASE}/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...form,
          country,
          city: city ? `${city}, ${country}` : country,
          service_type: careNeeded,
        }),
      })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const firstFieldError =
          data?.errors && typeof data.errors === 'object'
            ? Object.values(data.errors).flat()[0]
            : null

        setFeedback({
          type: 'error',
          msg: sanitizeErrorMessage(
            firstFieldError || data?.message,
            'We could not process your dispatch request right now. Please check your details and try again.'
          ),
        })
        return
      }

      setFeedback({
        type: 'success',
        msg: sanitizeErrorMessage(
          data?.message,
          `Dispatch confirmed! Reference #${data?.data?.reference_code || 'MSD-001'}. A Medserd care coordinator will reach out shortly.`
        ),
      })
      setForm({ patient_name: '', phone: '', address: '', notes: '' })
    } catch {
      setFeedback({
        type: 'error',
        msg: 'Connection issue while sending your request. Please check your network and try again.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-emerald-50/40 text-slate-800 flex flex-col"
      onClick={() => setOpenMenu(null)}
    >
      <CustomCursor />

      {/* Frost Sticky Navbar */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-white/65 backdrop-blur-xl border-b border-white/70 shadow-sm'
            : 'bg-white/85 backdrop-blur-md border-b border-slate-200/70'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
          <a
            href="/"
            className="text-xl font-extrabold tracking-tight text-slate-900 hover:scale-[1.02] transition-transform"
          >
            Med<span className="text-emerald-600">serd</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-700">
            {/* Services Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenMenu('services')}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setOpenMenu(openMenu === 'services' ? null : 'services')
                }}
                className="inline-flex items-center gap-1 py-2 hover:text-emerald-600 transition-colors"
              >
                <span>Services</span>
                <span className="text-xs opacity-70">▾</span>
              </button>

              {openMenu === 'services' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute left-0 top-full w-64 rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-xl p-2 space-y-1"
                >
                  {services.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setOpenMenu(null)
                        openDispatch(s.title)
                      }}
                      className="w-full text-left px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors flex items-center justify-between"
                    >
                      <span>{s.title}</span>
                      <span className="text-[11px] text-slate-400">{s.duration}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <a href="#highlights" className="hover:text-emerald-600 transition-colors">
              Why Medserd
            </a>
            <a href="#dispatch" className="hover:text-emerald-600 transition-colors">
              24/7 Dispatch
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href="/login"
              className="text-sm font-bold text-slate-700 hover:text-emerald-600 transition-colors"
            >
              Sign In
            </a>
            <MagneticButton
              onClick={() => openDispatch()}
              className="px-4 py-2 rounded-full text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
            >
              Book Visit
            </MagneticButton>
          </div>
        </div>
      </header>

      {/* Hero + Booking Bar + Home Service Photo */}
      <section className="py-12 lg:py-20 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-bold">
                Medserd Global Home Care
              </span>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 leading-[1.1] tracking-tight">
                Quality home healthcare,{' '}
                <span className="text-emerald-600">right at your doorstep.</span>
              </h1>
              <p className="text-slate-600 text-base sm:text-lg max-w-xl leading-relaxed">
                From routine checkups and post-op nursing to lab draws and physiotherapy—book
                trusted in-home care fast.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-4">
                <MagneticButton
                  onClick={() => openDispatch()}
                  className="px-6 py-3 rounded-full text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20"
                >
                  Request Home Visit →
                </MagneticButton>
                <a
                  href="#services"
                  className="px-5 py-3 rounded-full text-sm font-bold border border-slate-300/90 bg-white/80 text-slate-700 hover:border-emerald-500 hover:text-emerald-700 transition-all"
                >
                  Explore Services
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <TiltCard className="rounded-3xl overflow-hidden border border-white bg-white shadow-xl shadow-slate-200/70">
                <img
                  src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1000&q=80"
                  alt="Healthcare specialist providing in-home clinical care"
                  className="w-full h-72 sm:h-80 object-cover"
                />
                <div className="p-4 bg-white/95 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-extrabold text-slate-900">In-Home Clinical Visits</p>
                    <p className="text-slate-500">Homes, apartments & hotels</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                    24/7 Ready
                  </span>
                </div>
              </TiltCard>
            </div>
          </div>

          {/* Care Needed -> Country -> City Selector */}
          <div className="bg-white/80 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-4">
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  Care Needed
                </label>
                <select
                  value={careNeeded}
                  onChange={(e) => setCareNeeded(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold hover:border-emerald-400 transition-colors"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  Country
                </label>
                <select
                  value={country}
                  onChange={(e) => onCountryChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold hover:border-emerald-400 transition-colors"
                >
                  {locations.map((loc) => (
                    <option key={loc.country} value={loc.country}>
                      {loc.country}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  City
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold hover:border-emerald-400 transition-colors"
                >
                  {cityList.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <MagneticButton
                  onClick={() => openDispatch()}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Book Now →
                </MagneticButton>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-500">
              <span className="text-emerald-700 font-semibold">
                ● Active in {city || country}, {country}
              </span>
              <span>Est. arrival: 45 – 75 mins</span>
            </div>
          </div>
        </div>
      </section>

      {/* Services with Home Care Photos & Tilt Cards (No Prices on Cards) */}
      <section id="services" className="py-16 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <Reveal className="mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Home Care Menu
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              In-Home Medical Services
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {loadingServices
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-64 rounded-2xl bg-white/80 border border-slate-200 animate-pulse"
                  />
                ))
              : services.map((s, idx) => (
                  <Reveal key={s.id} delay={idx * 70}>
                    <TiltCard className="h-full rounded-2xl bg-white/90 border border-slate-200/90 hover:border-emerald-500 hover:shadow-lg transition-all overflow-hidden flex flex-col justify-between group">
                      <div>
                        <div className="h-44 overflow-hidden bg-slate-100">
                          <img
                            src={s.image}
                            alt={s.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                        <div className="p-5">
                          <h3 className="font-extrabold text-slate-900 text-lg group-hover:text-emerald-700 transition-colors">
                            {s.title}
                          </h3>
                          <p className="text-sm text-slate-600 mt-1.5">{s.desc}</p>
                        </div>
                      </div>
                      <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-sm bg-slate-50/60">
                        <span className="text-xs font-medium text-slate-500">
                          {s.duration}
                        </span>
                        <button
                          type="button"
                          onClick={() => openDispatch(s.title)}
                          className="font-bold text-emerald-600 hover:text-emerald-700 transition-transform group-hover:translate-x-0.5"
                        >
                          Request →
                        </button>
                      </div>
                    </TiltCard>
                  </Reveal>
                ))}
          </div>
        </div>
      </section>

      {/* Care Experience Highlights */}
      <section id="highlights" className="py-16 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <Reveal className="mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              How We Care
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Built for Calm, Reliable Home Visits
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CARE_PILLARS.map((item, idx) => (
              <Reveal key={item.title} delay={idx * 90}>
                <TiltCard className="h-full rounded-2xl bg-white/85 backdrop-blur border border-slate-200/80 hover:border-emerald-400 hover:shadow-md transition-all overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-5 space-y-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                      {item.badge}
                    </span>
                    <h3 className="font-extrabold text-slate-900 text-lg">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 24/7 Dispatch Banner */}
      <section id="dispatch" className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <Reveal className="rounded-3xl bg-slate-900/95 text-white p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
            <div>
              <span className="text-xs font-bold uppercase text-emerald-400">
                24/7 Care Dispatch
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Need urgent home care today?
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                Submit a dispatch request in seconds and get connected with home care support.
              </p>
            </div>
            <MagneticButton
              onClick={() => openDispatch()}
              className="px-6 py-3 rounded-full text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-500 shrink-0"
            >
              Request Immediate Visit
            </MagneticButton>
          </Reveal>
        </div>
      </section>

      {/* Transparent Multi-Column Footer */}
      <footer className="bg-transparent border-t border-slate-200/60 py-12 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
            <div className="space-y-2">
              <div className="text-xl font-extrabold text-slate-900">
                Med<span className="text-emerald-600">serd</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                On-demand home healthcare, skilled nursing, and diagnostic dispatch across global
                hubs.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Care</p>
              <ul className="space-y-1.5 text-xs font-semibold text-slate-600">
                <li>
                  <a href="#services" className="hover:text-emerald-600 transition-colors">
                    Home Services
                  </a>
                </li>
                <li>
                  <a href="#highlights" className="hover:text-emerald-600 transition-colors">
                    Care Standards
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openDispatch()}
                    className="hover:text-emerald-600 transition-colors"
                  >
                    24/7 Dispatch Request
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Account</p>
              <ul className="space-y-1.5 text-xs font-semibold text-slate-600">
                <li>
                  <a href="/login" className="hover:text-emerald-600 transition-colors">
                    Sign In
                  </a>
                </li>
                <li>
                  <a href="/register" className="hover:text-emerald-600 transition-colors">
                    Create Account
                  </a>
                </li>
                <li>
                  <a href="/patient/dashboard" className="hover:text-emerald-600 transition-colors">
                    Patient Portal
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Active Selection
              </p>
              <p className="text-xs text-slate-600 font-semibold">
                {city || country}, {country}
              </p>
              <p className="text-xs text-slate-500">{careNeeded}</p>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200/50 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} Medserd. All rights reserved.</span>
            <button
              type="button"
              onClick={scrollToTop}
              className="px-4 py-1.5 rounded-full bg-white/70 hover:bg-white border border-slate-200/80 text-slate-700 font-bold transition-all hover:-translate-y-0.5"
            >
              ↑ Back to Top
            </button>
          </div>
        </div>
      </footer>

      {/* Dispatch Modal */}
      {dispatchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDispatchOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Request Home Visit</h3>
              <button
                type="button"
                onClick={() => setDispatchOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-rose-50 text-rose-800'
                }`}
              >
                {feedback.msg}
              </div>
            )}

            <form onSubmit={handleDispatch} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Your full name"
                value={form.patient_name}
                onChange={(e) => setForm({ ...form, patient_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="tel"
                required
                placeholder="Phone number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={country}
                  onChange={(e) => onCountryChange(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {locations.map((loc) => (
                    <option key={loc.country} value={loc.country}>
                      {loc.country}
                    </option>
                  ))}
                </select>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {cityList.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Street address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Symptoms or notes (optional)"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Submitting...' : 'Confirm Request →'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}