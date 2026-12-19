import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, API_BASE, getToken } from '../../services/api.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { resolveStorageUrl } from '../../utils/location.js'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import Toast from '../../components/common/Toast.jsx'
import MessagesTab from './tabs/MessagesTab.jsx'
import BookingDirectionsModal from '../../components/BookingDirectionsModal.jsx'
function VerificationBanner({ professional }) {
  if (!professional) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
        ⚠️ <strong>Profile Incomplete</strong> — Set up your professional profile to start
        receiving bookings.
      </div>
    )
  }
  if (!professional.is_approved) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
        ⏳ <strong>Pending Verification</strong> — Your license is under review. You cannot
        accept home visits until an admin approves you.
        {professional.rejection_reason && (
          <div className="mt-2 text-xs font-semibold text-red-700">
            Rejection Note: {professional.rejection_reason}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
      ✅ <strong>Verified Professional</strong> — You can review, accept, and complete home
      visits.
    </div>
  )
}

function paymentBadge(b) {
  const ps = (b.payment_status || '').toLowerCase()
  if (ps === 'held_in_escrow' || ps === 'paid' || ps === 'success') {
    return (
      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
        Escrow secured
      </span>
    )
  }
  if (ps === 'released' || ps === 'payout_complete') {
    return (
      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
        Payout complete
      </span>
    )
  }
  if (b.status === 'completed') {
    return (
      <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold text-sky-800">
        Awaiting payout
      </span>
    )
  }
  return (
    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
      Payment pending
    </span>
  )
}

export default function ProfessionalDashboard({
  currentUser: propUser,
  showToast: propShowToast,
  onSectionChange,
}) {
  const { user: authUser, logout } = useAuth()
  const navigate = useNavigate()
  const user = propUser || authUser

  const [tab, setTab] = useState(() => {
    return sessionStorage.getItem('professional_active_tab') || 'dashboard'
  })
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const [professional, setProfessional] = useState(null)
  const [bookings, setBookings] = useState([])
  const [notifications, setNotifications] = useState([])
  const [consultations, setConsultations] = useState([])
  const [services, setServices] = useState([])
  const [serviceAreas, setServiceAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [profileForm, setProfileForm] = useState({
    name: '',
    title: '',
    specialization: '',
    profession: '',
    bio: '',
    license_number: '',
    phone: '',
    email: '',
    hourly_rate: '',
    experience_years: '',
    is_available: true,
    service_ids: [],
    area_ids: [],
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileErrors, setProfileErrors] = useState({})
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [avatarSuccess, setAvatarSuccess] = useState('')

  const [consultForm, setConsultForm] = useState({
    booking_id: '',
    notes: '',
    diagnosis: '',
    prescriptions: '',
    recommendations: '',
    vitals: { bp: '', pulse: '', temp: '', weight: '', spo2: '' },
  })
  const [savingConsult, setSavingConsult] = useState(false)
  const [consultErrors, setConsultErrors] = useState({})
  const [consultSuccess, setConsultSuccess] = useState(false)

  const [completeModalBooking, setCompleteModalBooking] = useState(null)
  const [completeForm, setCompleteForm] = useState({
    diagnosis: '',
    prescriptions: '',
    recommendations: '',
    follow_up: false,
  })
  const [savingComplete, setSavingComplete] = useState(false)

  // Directions modal - holds the full booking object
  const [directionsBooking, setDirectionsBooking] = useState(null)

  const [statusFilter, setStatusFilter] = useState(() => {
    return sessionStorage.getItem('professional_booking_filter') || ''
  })

  useEffect(() => {
    sessionStorage.setItem('professional_active_tab', tab)
  }, [tab])

  useEffect(() => {
    sessionStorage.setItem('professional_booking_filter', statusFilter)
  }, [statusFilter])

  const showNotification = (message, type = 'success') => {
    if (propShowToast) propShowToast(message, type)
    else setToast({ message, type })
  }

  const getList = (response) => {
    if (Array.isArray(response?.data)) return response.data
    if (Array.isArray(response?.data?.data)) return response.data.data
    return []
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [pRes, bRes, nRes, cRes, sRes] = await Promise.all([
        api.professional.profile().catch(() => ({ data: null })),
        api.professional.bookings().catch(() => ({ data: [] })),
        api.notifications.list().catch(() => ({ data: [] })),
        api.consultations.list().catch(() => ({ data: [] })),
        api.services.list().catch(() => ({ data: [] })),
      ])

      const profData = pRes?.data || null
      setProfessional(profData)
      setBookings(getList(bRes))
      setNotifications(getList(nRes))
      setConsultations(getList(cRes))
      setServices(getList(sRes))
      setServiceAreas(profData?.serviceAreas || [])

      if (profData) {
        setProfileForm({
          name: profData.name || user?.name || '',
          title: profData.title || '',
          specialization: profData.specialization || '',
          profession: profData.profession || '',
          bio: profData.bio || '',
          license_number: profData.license_number || '',
          phone: profData.phone || user?.phone || '',
          email: profData.email || user?.email || '',
          hourly_rate: profData.hourly_rate ?? '',
          experience_years: profData.experience_years ?? '',
          is_available: profData.is_available ?? true,
          service_ids: profData.services?.map((s) => s.id) || [],
          area_ids: profData.serviceAreas?.map((a) => a.id) || [],
        })
      } else if (user) {
        setProfileForm((prev) => ({
          ...prev,
          name: user.name || '',
          email: user.email || '',
          phone: user.phone || '',
        }))
      }
    } catch (e) {
      setError(e.message || 'Unable to load professional dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleUpdateBooking = async (bookingId, status) => {
    try {
      const res = await api.professional.updateBookingStatus(bookingId, { status })
      showNotification(`Booking marked as ${status}.`)
      if (status === 'confirmed') {
        const updatedBooking =
          res?.data || bookings.find((b) => b.id === bookingId) || null
        if (updatedBooking) {
          setDirectionsBooking(updatedBooking)
        }
      }
      loadData()
    } catch (e) {
      showNotification(e.message || 'Failed to update booking.', 'error')
    }
  }

  const handleConfirmArrival = async (booking) => {
    try {
      await api.professional.confirmArrival(booking.id)
      showNotification('Arrival confirmed! Patient has been notified.')
      loadData()
    } catch (e) {
      showNotification(e.message || 'Could not confirm arrival.', 'error')
      throw e
    }
  }

  const openCompleteModal = (booking) => {
    setCompleteModalBooking(booking)
    setCompleteForm({
      diagnosis: '',
      prescriptions: '',
      recommendations: '',
      follow_up: false,
    })
  }

  const handleCompleteWithNotes = async (e) => {
    e.preventDefault()
    if (!completeModalBooking) return

    setSavingComplete(true)
    try {
      const notesParts = [
        completeForm.diagnosis && `Diagnosis: ${completeForm.diagnosis}`,
        completeForm.recommendations && `Recommendations: ${completeForm.recommendations}`,
        completeForm.follow_up ? 'Follow-up: Yes' : 'Follow-up: No',
      ].filter(Boolean)

      await api.consultations.create({
        booking_id: completeModalBooking.id,
        diagnosis: completeForm.diagnosis || null,
        notes: notesParts.join('\n') || 'Visit completed.',
        prescriptions: completeForm.prescriptions || null,
        recommendations: completeForm.recommendations || null,
      })

      await api.professional.updateBookingStatus(completeModalBooking.id, {
        status: 'completed',
      })

      setCompleteModalBooking(null)
      showNotification('Visit completed and clinical notes saved.')
      loadData()
    } catch (err) {
      showNotification(err.message || 'Failed to complete visit.', 'error')
    } finally {
      setSavingComplete(false)
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSavingProfile(true)
    setProfileErrors({})
    try {
      const res = await api.professional.updateProfile(profileForm)
      setProfessional(res.data)
      showNotification('Profile updated successfully!')
    } catch (err) {
      if (err.errors) setProfileErrors(err.errors)
      else showNotification(err.message || 'Failed to update profile.', 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleConsultSubmit = async (e) => {
    e.preventDefault()
    setSavingConsult(true)
    setConsultErrors({})
    setConsultSuccess(false)
    try {
      const payload = {
        ...consultForm,
        vitals: Object.fromEntries(
          Object.entries(consultForm.vitals).filter(
            ([, v]) => typeof v === 'string' && v.trim()
          )
        ),
      }
      await api.consultations.create(payload)
      setConsultSuccess(true)
      setConsultForm({
        booking_id: '',
        notes: '',
        diagnosis: '',
        prescriptions: '',
        recommendations: '',
        vitals: { bp: '', pulse: '', temp: '', weight: '', spo2: '' },
      })
      showNotification('Consultation record successfully saved!')
      loadData()
    } catch (err) {
      if (err.errors) setConsultErrors(err.errors)
      else showNotification(err.message || 'Failed to save record.', 'error')
    } finally {
      setSavingConsult(false)
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAllRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      showNotification('All notifications marked as read.')
    } catch (e) {
      showNotification(e.message, 'error')
    }
  }

  const toggleServiceId = (id) => {
    setProfileForm((prev) => ({
      ...prev,
      service_ids: prev.service_ids.includes(id)
        ? prev.service_ids.filter((i) => i !== id)
        : [...prev.service_ids, id],
    }))
  }

  const handleNavigateHome = () => {
    if (onSectionChange) onSectionChange('landing')
    else navigate('/')
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length
  const pendingBookings = bookings.filter((b) => b.status === 'pending')
  const confirmedBookings = bookings.filter((b) => b.status === 'confirmed')
  const completedBookings = bookings.filter((b) => b.status === 'completed')
  const totalEarned = completedBookings.reduce(
    (sum, b) => sum + Number(b.total_amount ?? b.amount ?? 0),
    0
  )

  const filteredBookings = statusFilter
    ? bookings.filter((b) => b.status === statusFilter)
    : bookings

  const navItems = [
    { id: 'dashboard', label: '🏠 Overview' },
    {
      id: 'bookings',
      label: `📋 Bookings${pendingBookings.length > 0 ? ` (${pendingBookings.length})` : ''}`,
    },
    { id: 'messages', label: '💬 Messages' },
    { id: 'document', label: '📝 Document Visit' },
    { id: 'records', label: '📄 Clinical Records' },
    {
      id: 'notifications',
      label: `🔔 Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
    },
    { id: 'profile', label: '👤 Professional Profile' },
  ]

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100 disabled:opacity-60'
  const labelClass = 'mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600'
  const cardClass = 'rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6'
  const primaryButton =
    'inline-flex items-center justify-center rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60'
  const secondaryButton =
    'inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60'

  const bookingActions = (b) => (
    <div className="flex flex-wrap gap-2">
      {(b.address || b.latitude || b.lat || b.longitude || b.lng) && (
        <button
          type="button"
          onClick={() => setDirectionsBooking(b)}
          className="rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100"
        >
          📍 Get Directions
        </button>
      )}

      {b.status === 'pending' && professional?.is_approved && (
        <>
          <button
            onClick={() => handleUpdateBooking(b.id, 'confirmed')}
            className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            Accept Visit
          </button>
          <button
            onClick={() => handleUpdateBooking(b.id, 'cancelled')}
            className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-red-50 hover:text-red-600"
          >
            Decline
          </button>
        </>
      )}

      {b.status === 'confirmed' && (
        <>
          <button
            onClick={() => openCompleteModal(b)}
            className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            Mark Completed
          </button>
          <button
            onClick={() => {
              setConsultForm((prev) => ({ ...prev, booking_id: String(b.id) }))
              setTab('document')
            }}
            className="rounded-full border border-emerald-600 px-4 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
          >
            Document Visit
          </button>
        </>
      )}
    </div>
  )

  const bookingDetails = (b) => (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-slate-900">{b.patient_name}</span>
        <StatusBadge status={b.status} />
        {paymentBadge(b)}
      </div>
      <p className="text-sm text-slate-600">
        {b.service?.name || 'Consultation'}
        {b.id ? ` · Booking #${b.id}` : ''}
        {b.scheduled_at ? ` · ${new Date(b.scheduled_at).toLocaleString()}` : ''}
      </p>
      {b.address && <p className="text-sm text-slate-500">📍 {b.address}</p>}
      {(b.total_amount != null || b.amount != null) && (
        <p className="text-xs font-semibold text-slate-700">
          Amount: ₦{Number(b.total_amount ?? b.amount).toLocaleString()}
        </p>
      )}
      {b.patient_phone && <p className="text-xs text-slate-500">📞 {b.patient_phone}</p>}
      {b.concern_description && (
        <p className="text-xs italic text-slate-600">"{b.concern_description}"</p>
      )}
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {/* Complete visit modal */}
      {completeModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Complete visit & add notes</h3>
            <p className="mt-1 text-xs text-slate-500">
              {completeModalBooking.patient_name} · Booking #{completeModalBooking.id}
            </p>
            <form onSubmit={handleCompleteWithNotes} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Clinical summary / diagnosis *
                </label>
                <textarea
                  required
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  placeholder="e.g. Mild upper respiratory infection"
                  value={completeForm.diagnosis}
                  onChange={(e) =>
                    setCompleteForm((prev) => ({ ...prev, diagnosis: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Prescribed medication / recommendations
                </label>
                <textarea
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  value={completeForm.prescriptions}
                  onChange={(e) =>
                    setCompleteForm((prev) => ({ ...prev, prescriptions: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Follow-up notes
                </label>
                <textarea
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  value={completeForm.recommendations}
                  onChange={(e) =>
                    setCompleteForm((prev) => ({ ...prev, recommendations: e.target.value }))
                  }
                />
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={completeForm.follow_up}
                  onChange={(e) =>
                    setCompleteForm((prev) => ({ ...prev, follow_up: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                Follow-up needed
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCompleteModalBooking(null)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingComplete}
                  className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white disabled:opacity-60"
                >
                  {savingComplete ? 'Saving…' : 'Save notes & complete →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Leaflet Directions Modal */}
      {directionsBooking && (
        <BookingDirectionsModal
          booking={directionsBooking}
          clinicianLocation={professional}
          onConfirmArrival={handleConfirmArrival}
          onClose={() => setDirectionsBooking(null)}
        />
      )}

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-700 font-bold text-white">
            {user?.name?.[0]?.toUpperCase() || 'D'}
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">{user?.name || 'Doctor'}</div>
            <div className="text-xs font-semibold text-emerald-600">Medserd Clinician</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="rounded-xl border border-slate-200 p-2"
        >
          ☰
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id)
                  setMobileMenuOpen(false)
                }}
                className={`rounded-xl px-4 py-3 text-left text-sm font-semibold ${
                  tab === item.id ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button onClick={handleNavigateHome} className="px-4 py-2 text-left text-sm font-semibold">
              ← Public Site
            </button>
            <button onClick={handleLogout} className="px-4 py-2 text-left text-sm font-semibold text-red-600">
              🚪 Sign Out
            </button>
          </nav>
        </div>
      )}

      <aside className="fixed left-0 top-0 z-20 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-700 text-lg font-bold text-white">
            {user?.name?.[0]?.toUpperCase() || 'D'}
          </div>
          <div className="min-w-0">
            <div className="truncate font-bold text-slate-900">{user?.name || 'Doctor'}</div>
            <div className="text-xs font-semibold text-emerald-600">Medserd Clinician</div>
          </div>
        </div>
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex w-full rounded-xl px-4 py-3 text-left text-sm font-semibold ${
                tab === item.id
                  ? 'border-l-4 border-emerald-600 bg-emerald-50 font-bold text-emerald-900'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="shrink-0 space-y-1 border-t border-slate-100 p-4">
          <button
            type="button"
            onClick={handleNavigateHome}
            className="w-full rounded-xl px-4 py-2 text-left text-xs font-bold uppercase text-slate-500"
          >
            ← Public Website
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-xl px-4 py-2 text-left text-xs font-bold uppercase text-red-600"
          >
            🚪 Sign Out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-6 lg:ml-64 lg:p-8">
        <div className="mx-auto max-w-5xl space-y-6">
          {loading && (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-500">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
              <p className="text-sm font-semibold">Loading clinician portal…</p>
            </div>
          )}

          {error && !loading && (
            <div className="flex justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              <span>⚠️ {error}</span>
              <button className={secondaryButton} onClick={loadData}>
                Retry
              </button>
            </div>
          )}

          {!loading && !error && (
            <>
              {tab === 'dashboard' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                      Welcome, Dr. {user?.name?.trim()?.split(/\s+/).slice(-1)[0] || 'Clinician'} 🩺
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                      Your home-visit caseload, payments, and activity.
                    </p>
                  </div>

                  <VerificationBanner professional={professional} />

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {[
                      { icon: '📋', label: 'Pending', val: pendingBookings.length, bg: 'bg-amber-50 text-amber-700' },
                      { icon: '📅', label: 'Upcoming', val: confirmedBookings.length, bg: 'bg-sky-50 text-sky-700' },
                      { icon: '✅', label: 'Completed', val: completedBookings.length, bg: 'bg-emerald-50 text-emerald-700' },
                      { icon: '📄', label: 'Records', val: consultations.length, bg: 'bg-teal-50 text-teal-700' },
                      {
                        icon: '₦',
                        label: 'Total earned',
                        val: `₦${totalEarned.toLocaleString()}`,
                        bg: 'bg-violet-50 text-violet-700',
                      },
                    ].map((stat) => (
                      <div key={stat.label} className={cardClass}>
                        <div
                          className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl text-xl ${stat.bg}`}
                        >
                          {stat.icon}
                        </div>
                        <div className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                          {stat.val}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-500">
                          {stat.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {pendingBookings.slice(0, 3).map((b) => (
                    <div key={b.id} className={cardClass}>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        {bookingDetails(b)}
                        {bookingActions(b)}
                      </div>
                    </div>
                  ))}

                  {confirmedBookings.slice(0, 3).map((b) => (
                    <div key={b.id} className={cardClass}>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        {bookingDetails(b)}
                        {bookingActions(b)}
                      </div>
                    </div>
                  ))}

                  {pendingBookings.length === 0 && confirmedBookings.length === 0 && (
                    <EmptyState
                      icon="📅"
                      title="No pending or upcoming visits"
                      description="New patient requests will appear here."
                    />
                  )}
                </div>
              )}

              {tab === 'bookings' && (
                <div className="space-y-6">
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    Patient Booking Requests
                  </h1>
                  <div className="flex flex-wrap gap-2">
                    {[
                      ['', 'All'],
                      ['pending', 'Pending'],
                      ['confirmed', 'Confirmed'],
                      ['completed', 'Completed'],
                      ['cancelled', 'Cancelled'],
                    ].map(([value, label]) => (
                      <button
                        key={value || 'all'}
                        onClick={() => setStatusFilter(value)}
                        className={`rounded-full px-4 py-2 text-xs font-bold ${
                          statusFilter === value
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {filteredBookings.length === 0 ? (
                    <EmptyState
                      icon="📋"
                      title="No bookings"
                      description="Nothing in this filter."
                    />
                  ) : (
                    <div className="space-y-3">
                      {filteredBookings.map((b) => (
                        <div key={b.id} className={cardClass}>
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            {bookingDetails(b)}
                            {bookingActions(b)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'messages' && (
                <MessagesTab
                  conversations={bookings.filter((b) => b.status !== 'cancelled')}
                  otherParty="patient"
                />
              )}

              {tab === 'document' && (
                <div className="space-y-6">
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    Document Clinical Visit
                  </h1>
                  {consultSuccess && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                      ✅ Record saved. Patient can view it in their portal.
                    </div>
                  )}
                  <form onSubmit={handleConsultSubmit} className={`${cardClass} space-y-5`}>
                    <div>
                      <label className={labelClass}>Select booking *</label>
                      <select
                        className={inputClass}
                        value={consultForm.booking_id}
                        onChange={(e) =>
                          setConsultForm((prev) => ({ ...prev, booking_id: e.target.value }))
                        }
                        required
                      >
                        <option value="">Select…</option>
                        {bookings
                          .filter((b) => ['confirmed', 'completed'].includes(b.status))
                          .map((b) => (
                            <option key={b.id} value={b.id}>
                              #{b.id} — {b.patient_name} ({b.status})
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Diagnosis</label>
                      <input
                        className={inputClass}
                        value={consultForm.diagnosis}
                        onChange={(e) =>
                          setConsultForm((prev) => ({ ...prev, diagnosis: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Notes *</label>
                      <textarea
                        className={`${inputClass} min-h-28`}
                        required
                        value={consultForm.notes}
                        onChange={(e) =>
                          setConsultForm((prev) => ({ ...prev, notes: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Prescriptions</label>
                      <textarea
                        className={`${inputClass} min-h-20`}
                        value={consultForm.prescriptions}
                        onChange={(e) =>
                          setConsultForm((prev) => ({ ...prev, prescriptions: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Recommendations</label>
                      <textarea
                        className={`${inputClass} min-h-20`}
                        value={consultForm.recommendations}
                        onChange={(e) =>
                          setConsultForm((prev) => ({
                            ...prev,
                            recommendations: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingConsult || !professional?.is_approved}
                      className={primaryButton}
                    >
                      {savingConsult ? 'Saving…' : 'Save Consultation Record →'}
                    </button>
                  </form>
                </div>
              )}

              {tab === 'records' && (
                <div className="space-y-6">
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    Consultation History
                  </h1>
                  {consultations.length === 0 ? (
                    <EmptyState
                      icon="📄"
                      title="No records yet"
                      description="Completed visit notes will show here."
                    />
                  ) : (
                    <div className="space-y-4">
                      {consultations.map((c) => (
                        <div key={c.id} className={cardClass}>
                          <h3 className="font-bold">
                            Record #{c.id} — Booking #{c.booking_id}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {c.patient?.name || 'Patient'} ·{' '}
                            {c.created_at
                              ? new Date(c.created_at).toLocaleDateString()
                              : ''}
                          </p>
                          <div className="mt-3 space-y-1 text-sm text-slate-700">
                            {c.diagnosis && (
                              <p>
                                <strong>Diagnosis:</strong> {c.diagnosis}
                              </p>
                            )}
                            {c.notes && (
                              <p>
                                <strong>Notes:</strong> {c.notes}
                              </p>
                            )}
                            {c.prescriptions && (
                              <p>
                                <strong>Prescriptions:</strong> {c.prescriptions}
                              </p>
                            )}
                            {c.recommendations && (
                              <p>
                                <strong>Recommendations:</strong> {c.recommendations}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'notifications' && (
                <div className="space-y-6">
                  <div className="flex justify-between gap-3">
                    <h1 className="text-2xl font-extrabold text-slate-900">Notifications</h1>
                    {unreadCount > 0 && (
                      <button className={secondaryButton} onClick={handleMarkAllRead}>
                        Mark all as read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <EmptyState
                      icon="🔔"
                      title="No notifications"
                      description="You're all caught up."
                    />
                  ) : (
                    <div className="space-y-3">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-2xl border p-4 ${
                            n.is_read
                              ? 'border-slate-100 bg-white'
                              : 'border-emerald-200 bg-emerald-50/50'
                          }`}
                        >
                          <h4 className="font-bold">{n.title}</h4>
                          <p className="mt-1 text-sm text-slate-600">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'profile' && (
                <div className="space-y-6">
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    My Professional Profile
                  </h1>

                  {/* Professional Avatar Card */}
                  <div className={`${cardClass} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                    <div className="flex items-center gap-4">
                      {avatarPreview ||
                      professional?.avatar_full_url ||
                      resolveStorageUrl(professional?.avatar_url || user?.avatar_url, API_BASE) ? (
                        <img
                          src={
                            avatarPreview ||
                            professional?.avatar_full_url ||
                            resolveStorageUrl(professional?.avatar_url || user?.avatar_url, API_BASE)
                          }
                          alt={professional?.name || user?.name || 'Clinician avatar'}
                          className="h-16 w-16 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="h-16 w-16 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-lg font-extrabold shrink-0">
                          {(professional?.name || user?.name || 'C')[0].toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-bold text-slate-900">Profile Photo</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          JPG, PNG, or WebP up to 5MB.
                        </p>
                        {avatarError && (
                          <p className="text-xs text-red-600 mt-1">{avatarError}</p>
                        )}
                        {avatarSuccess && !avatarError && (
                          <p className="text-xs text-emerald-700 mt-1">{avatarSuccess}</p>
                        )}
                      </div>
                    </div>
                    <label className="inline-flex items-center justify-center cursor-pointer px-4 py-2.5 rounded-full text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition">
                      {uploadingAvatar ? 'Uploading…' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingAvatar}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          setAvatarError('')
                          setAvatarSuccess('')
                          const localUrl = URL.createObjectURL(file)
                          setAvatarPreview(localUrl)
                          setUploadingAvatar(true)
                          try {
                            const formData = new FormData()
                            formData.append('avatar', file)
                            const token = getToken()
                            const res = await fetch(`${API_BASE}/professional/avatar`, {
                              method: 'POST',
                              headers: {
                                Accept: 'application/json',
                                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                              },
                              body: formData,
                            })
                            const data = await res.json().catch(() => ({}))
                            if (!res.ok) {
                              setAvatarError(
                                data?.errors?.avatar?.[0] || data?.message || 'Avatar upload failed.'
                              )
                              setAvatarPreview(null)
                              return
                            }
                            setAvatarPreview(
                              data.avatar_full_url || resolveStorageUrl(data.avatar_url, API_BASE)
                            )
                            setAvatarSuccess(data.message || 'Profile photo updated.')
                            await loadData()
                          } catch {
                            setAvatarError('Network error while uploading avatar.')
                            setAvatarPreview(null)
                          } finally {
                            URL.revokeObjectURL(localUrl)
                            setUploadingAvatar(false)
                            e.target.value = ''
                          }
                        }}
                      />
                    </label>
                  </div>

                  <form onSubmit={handleSaveProfile} className={`${cardClass} space-y-5`}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>Full Name *</label>
                        <input
                          className={inputClass}
                          required
                          value={profileForm.name}
                          onChange={(e) =>
                            setProfileForm((prev) => ({ ...prev, name: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Title</label>
                        <input
                          className={inputClass}
                          value={profileForm.title}
                          onChange={(e) =>
                            setProfileForm((prev) => ({ ...prev, title: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>Specialization *</label>
                      <input
                        className={inputClass}
                        required
                        value={profileForm.specialization}
                        onChange={(e) =>
                          setProfileForm((prev) => ({
                            ...prev,
                            specialization: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Bio</label>
                      <textarea
                        className={`${inputClass} min-h-24`}
                        value={profileForm.bio}
                        onChange={(e) =>
                          setProfileForm((prev) => ({ ...prev, bio: e.target.value }))
                        }
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>License</label>
                        <input
                          className={inputClass}
                          value={profileForm.license_number}
                          onChange={(e) =>
                            setProfileForm((prev) => ({
                              ...prev,
                              license_number: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Hourly rate</label>
                        <input
                          type="number"
                          className={inputClass}
                          value={profileForm.hourly_rate}
                          onChange={(e) =>
                            setProfileForm((prev) => ({
                              ...prev,
                              hourly_rate: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>Services</label>
                      <div className="flex flex-wrap gap-2">
                        {services.map((s) => {
                          const active = profileForm.service_ids.includes(s.id)
                          return (
                            <button
                              type="button"
                              key={s.id}
                              onClick={() => toggleServiceId(s.id)}
                              className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                                active
                                  ? 'border border-emerald-600 bg-emerald-50 text-emerald-800'
                                  : 'border border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              {s.name}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                    <button type="submit" disabled={savingProfile} className={primaryButton}>
                      {savingProfile ? 'Saving…' : 'Update Profile →'}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}