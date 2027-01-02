import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, unwrapList } from '../../services/api.js'
import { useAuth } from '../../context/AuthContext.jsx'
import Toast from '../../components/common/Toast.jsx'
import { matchesProfessionQuery } from '../../utils/professions.js'
import { dedupeProfessionals, geocodeAddress, resolvePatientOrigin } from '../../utils/location.js'

// Tabs
import DashboardTab from './tabs/DashboardTab.jsx'
import BookVisitTab from './tabs/BookVisitTab.jsx'
import BookingsTab from './tabs/BookingsTab.jsx'
import FindProfessionalsTab from './tabs/FindProfessionalsTab.jsx'
import RecordsTab from './tabs/RecordsTab.jsx'
import NotificationsTab from './tabs/NotificationsTab.jsx'
import ProfileTab from './tabs/ProfileTab.jsx'

const createInitialBookingForm = (user) => ({
  professional_id: '',
  service_id: '',
  scheduled_at: '',
  patient_name: user?.name || '',
  patient_email: user?.email || '',
  patient_phone: user?.phone || '',
  address: user?.address || '',
  latitude: null,
  longitude: null,
  concern_description: '',
})

export default function PatientDashboard({
  currentUser: propUser,
  showToast: propShowToast,
  onSectionChange,
}) {
  const { user: authUser, logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [overrideUser, setOverrideUser] = useState(null)
  const user = overrideUser || propUser || authUser

  // Restore last active tab + filter from sessionStorage
  const [tab, setTab] = useState(() => {
    return sessionStorage.getItem('patient_active_tab') || 'dashboard'
  })
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState(null)

  // Data
  const [dashboard, setDashboard] = useState(null)
  const [bookings, setBookings] = useState([])
  const [consultations, setConsultations] = useState([])
  const [notifications, setNotifications] = useState([])
  const [professionals, setProfessionals] = useState([])
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Paystack escrow payment state
  const [payingBookingId, setPayingBookingId] = useState(null)
  const [verifyingPayment, setVerifyingPayment] = useState(false)

  // Preselected clinician from Find Professionals → Book Visit
  const [preselectedProfessional, setPreselectedProfessional] = useState(null)

  // Filters & forms
  const [bookingFilter, setBookingFilter] = useState(() => {
    return sessionStorage.getItem('patient_booking_filter') || 'all'
  })
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileErrors, setProfileErrors] = useState({})

  const [bookingForm, setBookingForm] = useState(() => createInitialBookingForm(user))
  const [bookingErrors, setBookingErrors] = useState({})
  const [submittingBooking, setSubmittingBooking] = useState(false)
  const [bookingSuccess, setBookingSuccess] = useState(null)

  const [profSearch, setProfSearch] = useState('')
  const [profSpec, setProfSpec] = useState('')
  const [gpsCoords, setGpsCoords] = useState(null)
  const [geocodedProfileCoords, setGeocodedProfileCoords] = useState(null)

  const bookedProfessionalIds = useMemo(() => {
    const inactive = new Set(['cancelled', 'canceled', 'completed', 'rejected', 'declined', 'failed'])
    const ids = new Set()
    for (const b of bookings || []) {
      const status = String(b?.status || '').toLowerCase()
      const profId = b?.professional_id ?? b?.professional?.id
      if (profId != null && !inactive.has(status)) {
        ids.add(String(profId))
      }
    }
    return ids
  }, [bookings])

  const patientOrigin = useMemo(
    () =>
      resolvePatientOrigin({
        gpsCoords,
        pinCoords:
          bookingForm.latitude != null && bookingForm.longitude != null
            ? { lat: bookingForm.latitude, lng: bookingForm.longitude }
            : null,
        user,
        geocodedCoords: geocodedProfileCoords,
      }),
    [gpsCoords, bookingForm.latitude, bookingForm.longitude, user, geocodedProfileCoords]
  )

  useEffect(() => {
    if (!user?.address || (user?.latitude != null && user?.longitude != null)) return
    let active = true
    geocodeAddress(user.address).then((coords) => {
      if (active && coords) setGeocodedProfileCoords(coords)
    })
    return () => {
      active = false
    }
  }, [user?.address, user?.latitude, user?.longitude])

  // Persist tab + filter
  useEffect(() => {
    sessionStorage.setItem('patient_active_tab', tab)
  }, [tab])

  useEffect(() => {
    sessionStorage.setItem('patient_booking_filter', bookingFilter)
  }, [bookingFilter])

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        address: user.address || '',
      })
      setBookingForm((prev) => ({
        ...prev,
        patient_name: prev.patient_name || user.name || '',
        patient_email: prev.patient_email || user.email || '',
        patient_phone: prev.patient_phone || user.phone || '',
        address: prev.address || user.address || '',
      }))
    }
  }, [user])

  // Clear preselect when leaving the book tab
  useEffect(() => {
    if (tab !== 'book') {
      setPreselectedProfessional(null)
    }
  }, [tab])

  const triggerToast = useCallback(
    (message, type = 'success') => {
      if (propShowToast) propShowToast(message, type)
      setToast({ message, type })
      setTimeout(() => setToast(null), 3500)
    },
    [propShowToast]
  )

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [dashRes, bRes, cRes, nRes, pRes, sRes] = await Promise.all([
        api.patient.dashboard().catch(() => null),
        api.bookings.list().catch(() => ({ data: [] })),
        api.consultations.list().catch(() => ({ data: [] })),
        api.notifications.list().catch(() => ({ data: [] })),
        api.professionals.list({ available: true }).catch(() => ({ data: [] })),
        api.services.list().catch(() => ({ data: [] })),
      ])

      if (dashRes?.data) setDashboard(dashRes.data)
      setBookings(unwrapList(bRes))
      setConsultations(unwrapList(cRes))
      setNotifications(unwrapList(nRes))
      setProfessionals(dedupeProfessionals(unwrapList(pRes)))
      setServices(unwrapList(sRes))
    } catch (e) {
      setError(e.message || 'Unable to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  // Verify Paystack reference if redirected back to dashboard with ?reference=... or ?trxref=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const reference = params.get('reference') || params.get('trxref')
    if (!reference) return

    let active = true
    ;(async () => {
      setVerifyingPayment(true)
      try {
        await api.payment.verify({ reference })
        if (!active) return
        triggerToast('Payment verified! Your booking escrow payment is confirmed.')
        setTab('bookings')
        await loadDashboard()
      } catch (err) {
        if (!active) return
        triggerToast(err.message || 'Could not verify Paystack payment.', 'error')
      } finally {
        if (active) {
          setVerifyingPayment(false)
          params.delete('reference')
          params.delete('trxref')
          const cleanQuery = params.toString()
          const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`
          window.history.replaceState({}, '', nextUrl)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [loadDashboard, triggerToast])

  const getPaymentIdempotencyKey = (bookingId) => {
    const storageKey = `medserd_idem_booking_${bookingId}`
    try {
      const existing = sessionStorage.getItem(storageKey)
      if (existing) return existing
      const created =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `idem_${crypto.randomUUID()}`
          : `idem_${bookingId}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
      sessionStorage.setItem(storageKey, created)
      return created
    } catch {
      return `idem_${bookingId}_${Date.now()}`
    }
  }

  // Payment
  const handlePayEscrow = useCallback(
    async (bookingId) => {
      if (!bookingId || payingBookingId) return
      setPayingBookingId(bookingId)
      try {
        const idempotencyKey = getPaymentIdempotencyKey(bookingId)
        const res = await api.payment.initializeEscrow(
          { booking_id: bookingId, gateway: 'paystack' },
          idempotencyKey
        )

        const paymentStatus = res?.data?.payment_status || res?.payment_status
        if (paymentStatus === 'paid') {
          sessionStorage.removeItem(`medserd_idem_booking_${bookingId}`)
          triggerToast('Payment already confirmed.')
          await loadDashboard()
          setPayingBookingId(null)
          return
        }

        const checkoutUrl =
          res?.data?.checkout_url ||
          res?.checkout_url ||
          res?.data?.authorization_url ||
          res?.authorization_url

        if (checkoutUrl) {
          window.location.href = checkoutUrl
        } else {
          triggerToast('Could not get payment link. Please try again.', 'error')
          setPayingBookingId(null)
        }
      } catch (err) {
        triggerToast(err.message || 'Could not initialize payment.', 'error')
        setPayingBookingId(null)
      }
    },
    [loadDashboard, payingBookingId, triggerToast]
  )

  const handleCancelBooking = useCallback(
    async (id) => {
      if (!window.confirm('Are you sure you want to cancel this home visit request?')) return
      try {
        await api.patient.cancelBooking(id)
        triggerToast('Booking cancelled successfully.')
        await loadDashboard()
      } catch (e) {
        triggerToast(e.message || 'Failed to cancel booking.', 'error')
      }
    },
    [loadDashboard, triggerToast]
  )

  const handleSaveProfile = useCallback(
    async (e) => {
      e.preventDefault()
      setSavingProfile(true)
      setProfileErrors({})
      try {
        await api.patient.updateProfile(profileForm)
        triggerToast('Profile updated successfully!')
      } catch (err) {
        if (err.errors) setProfileErrors(err.errors)
        else triggerToast(err.message || 'Could not save profile.', 'error')
      } finally {
        setSavingProfile(false)
      }
    },
    [profileForm, triggerToast]
  )

  const handleBookingSubmit = useCallback(
    async (e) => {
      e.preventDefault()
      if (submittingBooking) return

      setSubmittingBooking(true)
      setBookingErrors({})
      setBookingSuccess(null)
      try {
        const defaultScheduledAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()
        const payload = {
          ...bookingForm,
          patient_name: (bookingForm.patient_name || user?.name || 'Patient').trim(),
          patient_phone: (bookingForm.patient_phone || user?.phone || '').trim() || undefined,
          concern_description: (bookingForm.concern_description || '').trim() || undefined,
          scheduled_at: bookingForm.scheduled_at || defaultScheduledAt,
          latitude:
            bookingForm.latitude !== null && bookingForm.latitude !== ''
              ? Number(bookingForm.latitude)
              : null,
          longitude:
            bookingForm.longitude !== null && bookingForm.longitude !== ''
              ? Number(bookingForm.longitude)
              : null,
        }
        const res = await api.bookings.create(payload)
        setBookingSuccess(res.data || res)
        setPreselectedProfessional(null) // clear after successful book
        setBookingForm((prev) => ({
          ...createInitialBookingForm(user),
          patient_name: prev.patient_name,
          patient_email: prev.patient_email,
          patient_phone: prev.patient_phone,
        }))
        triggerToast('Home visit request submitted successfully!')
        await loadDashboard()
      } catch (err) {
        if (err.errors) setBookingErrors(err.errors)
        else
          triggerToast(err.message || 'Visit request could not be processed.', 'error')
      } finally {
        setSubmittingBooking(false)
      }
    },
    [bookingForm, loadDashboard, triggerToast, submittingBooking, user]
  )

  const handleMarkAllRead = useCallback(async () => {
    try {
      await api.notifications.markAllRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      triggerToast('All notifications marked as read.')
    } catch (e) {
      triggerToast(e.message || 'Could not mark notifications as read.', 'error')
    }
  }, [triggerToast])

  const handleMarkSingleRead = useCallback(async (id) => {
    try {
      await api.notifications.markRead(id)
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      )
    } catch {
      // silent
    }
  }, [])

  const handleBackToHome = useCallback(() => {
    if (onSectionChange) onSectionChange('landing')
    else navigate('/')
  }, [onSectionChange, navigate])

  // Called from FindProfessionalsTab when user clicks "Book Visit"
  const handleBookFromFind = useCallback((professionalOrId) => {
    // Support both full object and plain id
    const professional =
      typeof professionalOrId === 'object' && professionalOrId !== null
        ? professionalOrId
        : { id: professionalOrId }

    setPreselectedProfessional(professional)
    setBookingForm((prev) => ({
      ...prev,
      professional_id: String(professional.id),
    }))
    setTab('book')
  }, [])

  // Derived
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  )

  const filteredBookings = useMemo(
    () =>
      bookingFilter === 'all'
        ? bookings
        : bookings.filter((b) => b.status === bookingFilter),
    [bookings, bookingFilter]
  )

  const upcomingBookings = useMemo(
    () =>
      dashboard?.upcoming_bookings ||
      bookings.filter((b) => ['pending', 'confirmed'].includes(b.status)),
    [dashboard, bookings]
  )

  const uniqueSpecs = useMemo(
    () => [...new Set(professionals.map((p) => p.specialization).filter(Boolean))],
    [professionals]
  )

  const filteredProfessionals = useMemo(() => {
    const q = profSearch.trim()
    const spec = profSpec.trim().toLowerCase()
    return professionals.filter((p) => {
      const matchesQuery = !q || matchesProfessionQuery(p, q)
      const matchesSpec =
        !spec ||
        p.specialization?.trim().toLowerCase() === spec ||
        p.profession?.trim().toLowerCase() === spec
      return matchesQuery && matchesSpec
    })
  }, [professionals, profSearch, profSpec])

  const navItems = useMemo(
    () => [
      { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
      { id: 'book', label: 'Request Visit', icon: '📅' },
      { id: 'bookings', label: 'My Bookings', icon: '📋', count: bookings.length },
      { id: 'find', label: 'Find Professionals', icon: '🔍' },
      { id: 'records', label: 'Medical Records', icon: '📄', count: consultations.length },
      { id: 'notifications', label: 'Notifications', icon: '🔔', count: unreadCount },
      { id: 'profile', label: 'Profile', icon: '👤' },
    ],
    [bookings.length, consultations.length, unreadCount]
  )

  return (
    <div className="min-h-screen bg-cw-page flex flex-col lg:flex-row font-sans text-cw-body antialiased">
      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* Mobile header */}
      <div className="lg:hidden sticky top-0 z-40 bg-white border-b border-cw-border px-4 py-3.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cw-primary flex items-center justify-center text-white font-bold text-sm">
            ✦
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-cw-heading leading-none">Medserd</h2>
            <span className="text-[10px] uppercase font-bold text-cw-primary tracking-wider">
              Patient Portal
            </span>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-xl border border-cw-border text-cw-heading hover:bg-cw-bg-soft transition"
        >
          ☰
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden backdrop-blur-xs flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 bg-white h-full flex flex-col justify-between p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-cw-border">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-cw-primary flex items-center justify-center text-white font-bold">
                    ✦
                  </div>
                  <div>
                    <h3 className="font-extrabold text-cw-heading text-sm">Medserd</h3>
                    <p className="text-[10px] text-cw-muted">Patient Dashboard</p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-7 h-7 rounded-full bg-cw-bg-soft flex items-center justify-center"
                >
                  ×
                </button>
              </div>

              <div className="p-3 rounded-2xl bg-cw-bg-soft border border-cw-border flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-cw-primary-light text-cw-dark-green font-extrabold text-sm flex items-center justify-center">
                  {user?.name?.[0]?.toUpperCase() || 'P'}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-cw-heading truncate">
                    {user?.name || 'Patient'}
                  </div>
                  <div className="text-[10px] text-cw-muted truncate">{user?.email}</div>
                </div>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setTab(item.id)
                      setMobileMenuOpen(false)
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                      tab === item.id
                        ? 'bg-cw-primary text-white'
                        : 'text-cw-heading hover:bg-cw-bg-soft'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </div>
                    {item.count > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/20">
                        {item.count}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>

            <div className="pt-4 border-t border-cw-border space-y-2">
              <button
                onClick={handleBackToHome}
                className="w-full py-2.5 rounded-xl border border-cw-border text-xs font-bold text-cw-heading hover:bg-cw-bg-soft"
              >
                ← Back to Home
              </button>
              <button
                onClick={logout}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between bg-white border-r border-cw-border h-screen sticky top-0 p-5">
        <div className="space-y-6">
          <button
            onClick={handleBackToHome}
            className="flex items-center gap-3 text-left w-full group"
          >
            <div className="w-10 h-10 rounded-xl bg-cw-primary flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition">
              ✦
            </div>
            <div>
              <span className="text-base font-extrabold text-cw-heading">
                Med<span className="text-cw-primary">serd</span>
              </span>
              <div className="text-[10px] uppercase font-bold tracking-wider text-cw-primary">
                Patient Portal
              </div>
            </div>
          </button>

          <div className="p-3.5 rounded-2xl bg-cw-bg-page border border-cw-border flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-cw-primary-light text-cw-dark-green font-extrabold text-sm flex items-center justify-center">
              {user?.name?.[0]?.toUpperCase() || 'P'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-cw-heading truncate">
                {user?.name || 'Patient'}
              </div>
              <div className="text-[11px] text-cw-muted truncate capitalize">
                {user?.role || 'Patient'} Account
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                  tab === item.id
                    ? 'bg-cw-primary text-white shadow-sm'
                    : 'text-cw-heading hover:bg-cw-bg-soft'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                {item.count > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      tab === item.id
                        ? 'bg-white/20'
                        : 'bg-cw-primary-light text-cw-dark-green'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-cw-border space-y-2">
          <button
            onClick={handleBackToHome}
            className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-cw-muted hover:text-cw-heading hover:bg-cw-bg-soft"
          >
            ← Return to Homepage
          </button>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50"
          >
            ⎋ Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 overflow-x-hidden p-4 sm:p-6 lg:p-10 max-w-7xl">
        {verifyingPayment && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-sm font-semibold text-emerald-900">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
            <span>Verifying your Paystack payment with Medserd…</span>
          </div>
        )}

        {loading && (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-500">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
            <p className="text-sm font-semibold">Loading your dashboard…</p>
          </div>
        )}

        {error && !loading && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-sm text-red-800">
            <span>⚠️ {error}</span>
            <button
              onClick={loadDashboard}
              className="px-4 py-1.5 rounded-full text-xs font-bold bg-white border border-red-300 hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            {tab === 'dashboard' && (
              <DashboardTab
                user={user}
                dashboard={dashboard}
                bookings={bookings}
                consultations={consultations}
                notifications={notifications}
                unreadCount={unreadCount}
                upcomingBookings={upcomingBookings}
                onTabChange={setTab}
                onCancelBooking={handleCancelBooking}
                onMarkRead={handleMarkSingleRead}
                onPayEscrow={handlePayEscrow}
                payingBookingId={payingBookingId}
              />
            )}

            {tab === 'book' && (
              <BookVisitTab
                user={user}
                patientOrigin={patientOrigin}
                professionals={professionals}
                services={services}
                bookingForm={bookingForm}
                setBookingForm={setBookingForm}
                bookingErrors={bookingErrors}
                submitting={submittingBooking}
                bookingSuccess={bookingSuccess}
                onSubmit={handleBookingSubmit}
                onResetSuccess={() => {
                  setBookingSuccess(null)
                  setPreselectedProfessional(null)
                }}
                onGoToBookings={() => {
                  setBookingSuccess(null)
                  setPreselectedProfessional(null)
                  setTab('bookings')
                }}
                onPayEscrow={handlePayEscrow}
                payingBookingId={payingBookingId}
                preselectedProfessional={preselectedProfessional}
              />
            )}

            {tab === 'bookings' && (
              <BookingsTab
                filteredBookings={filteredBookings}
                bookingFilter={bookingFilter}
                setBookingFilter={setBookingFilter}
                onCancelBooking={handleCancelBooking}
                onNewRequest={() => setTab('book')}
                onPayEscrow={handlePayEscrow}
                payingBookingId={payingBookingId}
              />
            )}

            {tab === 'find' && (
              <FindProfessionalsTab
                filteredProfessionals={filteredProfessionals}
                uniqueSpecs={uniqueSpecs}
                profSearch={profSearch}
                setProfSearch={setProfSearch}
                profSpec={profSpec}
                setProfSpec={setProfSpec}
                patientCoords={patientOrigin}
                bookedProfessionalIds={bookedProfessionalIds}
                onSetPatientCoords={(coords) => {
                  setGpsCoords(coords || null)
                  setBookingForm((prev) => ({
                    ...prev,
                    latitude: coords?.lat ?? null,
                    longitude: coords?.lng ?? null,
                  }))
                }}
                onBook={handleBookFromFind}
              />
            )}

            {tab === 'records' && <RecordsTab consultations={consultations} />}

            {tab === 'notifications' && (
              <NotificationsTab
                notifications={notifications}
                onMarkAllRead={handleMarkAllRead}
                onMarkSingleRead={handleMarkSingleRead}
              />
            )}

            {tab === 'profile' && (
              <ProfileTab
                user={user}
                profileForm={profileForm}
                setProfileForm={setProfileForm}
                profileErrors={profileErrors}
                saving={savingProfile}
                onSubmit={handleSaveProfile}
                onAvatarUpdated={() => loadDashboard()}
                onPasswordUpdated={async (updatedUser) => {
                  setOverrideUser((prev) => ({
                    ...(prev || user || {}),
                    ...(updatedUser || {}),
                    has_password: true,
                  }))
                  if (typeof refreshUser === 'function') {
                    await refreshUser()
                  }
                  await loadDashboard()
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  )
}