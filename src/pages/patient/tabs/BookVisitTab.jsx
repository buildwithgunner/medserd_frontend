import { useState, useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import {
  MapPin,
  LocateFixed,
  Search,
  Check,
  Clock,
  CalendarClock,
  Stethoscope,
  FlaskConical,
  ArrowLeft,
  ChevronRight,
  CreditCard,
  X,
} from 'lucide-react'
import LiveVisitTracker from '../../../components/LiveVisitTracker.jsx'
import PaymentMethodModal, { getPaymentMethodLabel } from '../../../components/PaymentMethodModal.jsx'
import { ChatModal } from './BookingsTab.jsx'
import {
  dedupeProfessionals,
  enrichProfessionalsWithProximity,
  formatEtaFromMinutes,
  getMapTileConfig,
  getRoadRoute,
  isValidCoords,
  lookupStreetAddress,
  resolvePatientOrigin,
  resolveProfessionalOrigin,
  shouldAcceptGpsFix,
  toValidNumber,
} from '../../../utils/location.js'
import {
  formatProfessionalName,
  getProfessionSuggestions,
  matchesProfessionQuery,
} from '../../../utils/professions.js'

const DEFAULT_CENTER = [9.0765, 7.3986]
const FALLBACK_VISIT_PRICE = 15000

const COMMON_CARE_REQUESTS = [
  { label: 'General Practitioner', sub: 'Fever, malaria, checkup' },
  { label: 'Nurse', sub: 'Wound care, IV drip, vitals' },
  { label: 'Midwife', sub: 'Maternity & newborn care' },
  { label: 'Physiotherapist', sub: 'Back pain, rehab, mobility' },
  { label: 'Medical Lab Scientist', sub: 'Home blood & sample tests' },
]

const originIcon = L.divIcon({
  className: '',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#ffffff;border:3px solid #14532d;box-shadow:0 3px 10px rgba(0,0,0,0.25);font-size:14px;">🩺</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
})

const homePinIcon = L.divIcon({
  className: '',
  html: `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:#15803d;color:#ffffff;padding:4px 9px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.22);margin-bottom:4px;">
        Visit here
      </div>
      <div style="width:16px;height:16px;border-radius:9999px;background:#ffffff;border:5px solid #15803d;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
})

function FitRouteBounds({ points, fallbackCenter }) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
      if (points.length >= 2) {
        map.fitBounds(points, { padding: [44, 44], maxZoom: 16 })
      } else if (points.length === 1) {
        map.setView(points[0], 15)
      } else if (fallbackCenter) {
        map.setView(fallbackCenter, 13)
      }
    }, 100)
    return () => clearTimeout(timer)
  }, [map, points, fallbackCenter])

  return null
}

function ClickToPick({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

function resolveClinicianPrice(professional, selectedService) {
  const servicePrice = toValidNumber(selectedService?.base_price)
  const profRate = toValidNumber(professional?.hourly_rate)

  if (selectedService && servicePrice !== null && servicePrice > 0) {
    return { amount: servicePrice, unit: '' }
  }
  if (profRate !== null && profRate > 0) {
    return { amount: profRate, unit: '/hr' }
  }
  if (servicePrice !== null && servicePrice > 0) {
    return { amount: servicePrice, unit: '' }
  }
  return { amount: FALLBACK_VISIT_PRICE, unit: '' }
}

export default function BookVisitTab({
  user = null,
  patientOrigin = null,
  professionals = [],
  services = [],
  bookingForm,
  setBookingForm,
  bookingErrors,
  submitting,
  bookingSuccess,
  onSubmit,
  onResetSuccess,
  onGoToBookings,
  onPayEscrow,
  payingBookingId = null,
  onCancelRequest = null, // optional: parent can abort the in-flight request
}) {
  const [step, setStep] = useState('home') // 'home' | 'picker'
  const [scheduleLater, setScheduleLater] = useState(false)
  const [showMapDrawer, setShowMapDrawer] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('paystack')
  const [gpsCoords, setGpsCoords] = useState(null)

  const [locStatus, setLocStatus] = useState(null)
  const [locLoading, setLocLoading] = useState(false)
  const [routeInfo, setRouteInfo] = useState(null)
  const [etaLabel, setEtaLabel] = useState('—')
  const [profQuery, setProfQuery] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [chatBookingId, setChatBookingId] = useState(null)
  const [minDateTime] = useState(() =>
    new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16)
  )
  const lookupSeqRef = useRef(0)

  // ── Requesting / fallback phase ──────────────────────────────────────────
  // null | 'searching' | 'no_match' | 'timed_out'
  const [requestPhase, setRequestPhase] = useState(null)
  const requestTimeoutRef = useRef(null)

  const clearRequestPhase = () => {
    setRequestPhase(null)
    if (requestTimeoutRef.current) {
      clearTimeout(requestTimeoutRef.current)
      requestTimeoutRef.current = null
    }
  }

  const handleCancelRequest = () => {
    clearRequestPhase()
    onCancelRequest?.()
  }

  // Drive phase from the existing submitting prop + soft timeout
  useEffect(() => {
    if (submitting) {
      setRequestPhase('searching')

      // Soft timeout → show “no nearby professional” fallback
      requestTimeoutRef.current = setTimeout(() => {
        setRequestPhase('no_match')
      }, 25_000)
    } else {
      // Parent finished (success or error). Clear waiting UI unless we
      // already moved to a terminal “no_match” state the user still sees.
      if (requestPhase === 'searching') {
        clearRequestPhase()
      }
    }

    return () => {
      if (requestTimeoutRef.current) {
        clearTimeout(requestTimeoutRef.current)
      }
    }
  }, [submitting])

  // ── Location / ranking (unchanged) ───────────────────────────────────────
  const pinLat = toValidNumber(bookingForm.latitude)
  const pinLng = toValidNumber(bookingForm.longitude)
  const resolvedOrigin = useMemo(
    () =>
      resolvePatientOrigin({
        gpsCoords,
        pinCoords:
          isValidCoords(pinLat, pinLng) ? { lat: pinLat, lng: pinLng } : null,
        user,
        geocodedCoords: patientOrigin,
      }),
    [gpsCoords, pinLat, pinLng, user, patientOrigin]
  )

  const lat = resolvedOrigin?.lat ?? null
  const lng = resolvedOrigin?.lng ?? null
  const hasCoords = isValidCoords(lat, lng)

  const rankedProfessionals = useMemo(
    () =>
      enrichProfessionalsWithProximity(
        dedupeProfessionals(professionals),
        hasCoords ? { lat, lng } : null
      ),
    [professionals, hasCoords, lat, lng]
  )

  const matchingProfessionals = useMemo(() => {
    const q = profQuery.trim()
    if (!q) return rankedProfessionals
    return rankedProfessionals.filter((p) => matchesProfessionQuery(p, q))
  }, [rankedProfessionals, profQuery])

  const suggestions = useMemo(
    () => getProfessionSuggestions(profQuery),
    [profQuery]
  )

  const selectedService = useMemo(
    () =>
      services.find((s) => String(s.id) === String(bookingForm.service_id)) ||
      null,
    [services, bookingForm.service_id]
  )

  const selectedProfessional = useMemo(
    () =>
      rankedProfessionals.find(
        (p) => String(p.id) === String(bookingForm.professional_id)
      ) || null,
    [rankedProfessionals, bookingForm.professional_id]
  )

  const displayProfessional = selectedProfessional || matchingProfessionals[0] || null

  const originInfo = useMemo(() => {
    if (!displayProfessional) return null
    return displayProfessional._origin || resolveProfessionalOrigin(displayProfessional)
  }, [displayProfessional])

  useEffect(() => {
    if (!hasCoords || !originInfo) return
    const controller = new AbortController()

    getRoadRoute(originInfo.lat, originInfo.lng, lat, lng, {
      signal: controller.signal,
    }).then((res) => {
      if (controller.signal.aborted) return
      setRouteInfo(res)
      setEtaLabel(formatEtaFromMinutes(res.durationMin))
    })

    return () => {
      controller.abort()
    }
  }, [hasCoords, originInfo, lat, lng])

  const updatePinAndLookupAddress = async (newLat, newLng) => {
    const seq = ++lookupSeqRef.current
    const fixedLat = Number(newLat.toFixed(6))
    const fixedLng = Number(newLng.toFixed(6))

    setBookingForm((prev) => ({
      ...prev,
      latitude: fixedLat,
      longitude: fixedLng,
    }))
    setLocStatus({ type: 'info', text: 'Finding address…' })

    const resolvedAddress = await lookupStreetAddress(fixedLat, fixedLng)
    if (seq !== lookupSeqRef.current) return

    if (resolvedAddress) {
      setBookingForm((prev) => ({
        ...prev,
        address: resolvedAddress,
      }))
      setLocStatus(null)
    } else {
      setLocStatus({
        type: 'ok',
        text: 'Pin saved. You can type your street or landmark.',
      })
    }
  }

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocStatus({ type: 'err', text: 'Geolocation is not supported in this browser.' })
      return
    }

    setLocLoading(true)
    setLocStatus({ type: 'info', text: 'Detecting GPS location…' })

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextFix = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }
        if (shouldAcceptGpsFix(gpsCoords, nextFix)) {
          setGpsCoords(nextFix)
          await updatePinAndLookupAddress(nextFix.lat, nextFix.lng)
        } else if (!bookingForm.address && isValidCoords(nextFix.lat, nextFix.lng)) {
          await updatePinAndLookupAddress(nextFix.lat, nextFix.lng)
        }
        setLocLoading(false)
      },
      (err) => {
        setLocLoading(false)
        setLocStatus({
          type: 'err',
          text:
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied. Tap the map pin to pick your location.'
              : 'Could not detect GPS. Tap the map pin to pick your location.',
        })
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const openPickerWithQuery = (nextQuery = '') => {
    if (nextQuery) setProfQuery(nextQuery)
    setShowSuggestions(false)
    setStep('picker')
    if (!hasCoords && navigator.geolocation) {
      handleUseCurrentLocation()
    }
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (!bookingForm.professional_id && matchingProfessionals[0]) {
      setBookingForm((prev) => ({
        ...prev,
        professional_id: String(matchingProfessionals[0].id),
      }))
    }
    onSubmit(e)
  }

  const activeRoute = hasCoords && originInfo ? routeInfo : null
  const selectedPrice = selectedProfessional
    ? resolveClinicianPrice(selectedProfessional, selectedService)
    : null

  const boundsPoints = useMemo(() => {
    if (!hasCoords) return []
    if (!originInfo) return [[lat, lng]]
    if (activeRoute?.coordinates?.length > 1) return activeRoute.coordinates
    return [
      [originInfo.lat, originInfo.lng],
      [lat, lng],
    ]
  }, [hasCoords, originInfo, activeRoute, lat, lng])

  const fallbackCenter = useMemo(
    () => (originInfo ? [originInfo.lat, originInfo.lng] : DEFAULT_CENTER),
    [originInfo]
  )

  // ── Success screen ───────────────────────────────────────────────────────
  if (bookingSuccess) {
    return (
      <>
        <LiveVisitTracker
          booking={bookingSuccess}
          services={services}
          onOpenChat={(id) => setChatBookingId(id)}
          onPayEscrow={onPayEscrow}
          payingBookingId={payingBookingId}
          onGoToBookings={onGoToBookings}
          onResetSuccess={onResetSuccess}
        />
        {chatBookingId && (
          <ChatModal
            bookingId={chatBookingId}
            onClose={() => setChatBookingId(null)}
          />
        )}
      </>
    )
  }

  // ── REQUESTING / FALLBACK SCREEN ─────────────────────────────────────────
  if (
    requestPhase === 'searching' ||
    requestPhase === 'no_match' ||
    requestPhase === 'timed_out'
  ) {
    const isSearching = requestPhase === 'searching'

    return (
      <div className="mx-auto max-w-xl flex flex-col items-center justify-center min-h-[60vh] px-4 text-center space-y-6">
        {/* Spinner / icon */}
        <div className="relative">
          <div
            className={`h-16 w-16 rounded-full border-4 ${
              isSearching
                ? 'border-emerald-200 border-t-emerald-600 animate-spin'
                : 'border-amber-200 border-t-amber-500'
            }`}
          />
          {!isSearching && (
            <span className="absolute inset-0 flex items-center justify-center text-2xl">
              🩺
            </span>
          )}
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-extrabold text-slate-900">
            {isSearching
              ? 'Looking for a nearby clinician…'
              : 'No nearby professional available right now'}
          </h2>
          <p className="text-sm text-slate-500 max-w-xs mx-auto">
            {isSearching
              ? 'We’re matching you with a verified clinician. This usually takes under a minute.'
              : 'We’ll notify you as soon as a clinician opens up in your area. You can also try again later or adjust your location.'}
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
          {isSearching ? (
            <button
              type="button"
              onClick={handleCancelRequest}
              className="w-full rounded-full border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Cancel request
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  clearRequestPhase()
                  setStep('picker')
                }}
                className="w-full rounded-full border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Change location / filter
              </button>
              <button
                type="button"
                onClick={() => {
                  clearRequestPhase()
                  setStep('home')
                }}
                className="w-full rounded-full bg-[#15803d] py-3 text-sm font-bold text-white hover:bg-[#166534]"
              >
                Done
              </button>
            </>
          )}
        </div>

        {!isSearching && (
          <p className="text-[11px] text-slate-400">
            We’ll send a push / SMS the moment a clinician becomes available.
          </p>
        )}
      </div>
    )
  }

  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : ''

  // =========================================================================
  // SCREEN 1 — HOME / QUICK ENTRY
  // =========================================================================
  if (step === 'home') {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        {/* Greeting Header */}
        <header className="pt-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            {firstName ? `Great to see you, ${firstName}.` : 'Great to see you.'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Request a verified clinician to your doorstep in minutes.
          </p>
        </header>

        {/* 3 Compact Quick-Action Cards */}
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => openPickerWithQuery('')}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs hover:border-emerald-400 hover:bg-emerald-50/40 transition"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <Stethoscope className="h-4 w-4" />
            </span>
            <span className="text-xs font-extrabold text-slate-900">Home Visit</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setScheduleLater(true)
              openPickerWithQuery('')
            }}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs hover:border-emerald-400 hover:bg-emerald-50/40 transition"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <CalendarClock className="h-4 w-4" />
            </span>
            <span className="text-xs font-extrabold text-slate-900">Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => openPickerWithQuery('Medical Lab Scientist')}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs hover:border-emerald-400 hover:bg-emerald-50/40 transition"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
              <FlaskConical className="h-4 w-4" />
            </span>
            <span className="text-xs font-extrabold text-slate-900">Lab / Care</span>
          </button>
        </div>

        {/* Prominent Search Pill + Later Toggle */}
        <div className="relative">
          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white p-2 pl-4 shadow-sm focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-100">
            <Search className="h-4 w-4 shrink-0 text-slate-500" />
            <input
              type="text"
              value={profQuery}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setProfQuery(e.target.value)
                setShowSuggestions(true)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  openPickerWithQuery(profQuery)
                }
              }}
              placeholder="Which professional do you need?"
              className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setScheduleLater((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                scheduleLater
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Later
            </button>
          </div>

          {/* Predictive Profession Suggestions */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 z-30 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
              {suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => openPickerWithQuery(sug)}
                  className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  <span>{sug}</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Optional Scheduled Date/Time Pill when Later is toggled */}
        {scheduleLater && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-emerald-900">Preferred time</span>
            <input
              type="datetime-local"
              min={minDateTime}
              value={bookingForm.scheduled_at}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, scheduled_at: e.target.value })
              }
              className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none"
            />
          </div>
        )}

        {/* Recent / Common Care Requests */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
            Common Care Requests
          </p>
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {COMMON_CARE_REQUESTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => openPickerWithQuery(item.label)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                    <Clock className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{item.sub}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREEN 2 — VISIT LOCATION & NEARBY CLINICIANS (+ SCREEN 3 PAYMENT MODAL)
  // =========================================================================
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setStep('home')}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <span className="text-xs font-bold text-slate-500">
          Select location &amp; clinician
        </span>
      </div>

      <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
        {/* Clean Two-Row Rounded Card */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
          {/* Row 1: Patient Pinned / GPS Visit Location */}
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600 ring-4 ring-emerald-100" />
            <input
              id="address"
              type="text"
              required
              value={bookingForm.address}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, address: e.target.value })
              }
              placeholder="Enter visit address or tap pin"
              className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locLoading}
              className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
              title="Use current GPS"
            >
              {locLoading ? '…' : 'GPS'}
            </button>
            <button
              type="button"
              onClick={() => setShowMapDrawer((v) => !v)}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                showMapDrawer
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
              title="Adjust pin on map"
              aria-label="Adjust pin on map"
            >
              <MapPin className="h-4 w-4" />
            </button>
          </div>

          {/* Row 2: Selected Healthcare Profession / Keyword */}
          <div className="flex items-center gap-3 px-4 py-3 bg-slate-50/50">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={profQuery}
              onChange={(e) => setProfQuery(e.target.value)}
              placeholder="All Healthcare Professionals (filter by role or symptom)"
              className="w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
            {profQuery && (
              <button
                type="button"
                onClick={() => setProfQuery('')}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Clear filter"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {(bookingErrors.address || locStatus) && (
          <div className="px-1 text-xs">
            {bookingErrors.address && (
              <p className="text-red-600 font-semibold" role="alert">
                {bookingErrors.address[0]}
              </p>
            )}
            {locStatus && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={
                    locStatus.type === 'err'
                      ? 'text-red-600'
                      : locStatus.type === 'ok'
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }
                >
                  {locStatus.text}
                </p>
                {locStatus.type === 'err' && (
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                  >
                    <LocateFixed className="h-3 w-3" />
                    Use My Location
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Expandable Pin-Adjust Map */}
        {showMapDrawer && (
          <div className="relative h-60 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
            <MapContainer
              center={hasCoords ? [lat, lng] : fallbackCenter}
              zoom={hasCoords ? 15 : 13}
              className="h-full w-full z-0"
              scrollWheelZoom
              zoomControl={false}
            >
              <TileLayer {...getMapTileConfig()} />
              <FitRouteBounds points={boundsPoints} fallbackCenter={fallbackCenter} />
              <ClickToPick
                onPick={(pLat, pLng) => {
                  setGpsCoords(null)
                  updatePinAndLookupAddress(pLat, pLng)
                }}
              />

              {originInfo && (
                <Marker position={[originInfo.lat, originInfo.lng]} icon={originIcon}>
                  <Popup>{originInfo.label}</Popup>
                </Marker>
              )}

              {hasCoords && (
                <Marker
                  position={[lat, lng]}
                  icon={homePinIcon}
                  draggable
                  eventHandlers={{
                    dragend(e) {
                      const pos = e.target.getLatLng()
                      setGpsCoords(null)
                      updatePinAndLookupAddress(pos.lat, pos.lng)
                    },
                  }}
                >
                  <Popup>{bookingForm.address || 'Visit location'}</Popup>
                </Marker>
              )}

              {hasCoords && originInfo && activeRoute?.coordinates?.length > 1 && (
                <Polyline
                  positions={activeRoute.coordinates}
                  pathOptions={{
                    color: '#14532d',
                    weight: 4,
                    opacity: 0.9,
                    dashArray: activeRoute.isFallback ? '8 8' : undefined,
                  }}
                />
              )}
            </MapContainer>

            {hasCoords && originInfo && activeRoute?.distanceKm != null && (
              <div className="absolute left-3 top-3 z-10 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-800 shadow-md">
                {activeRoute.distanceKm} km · ~{activeRoute.durationMin} min
              </div>
            )}

            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locLoading}
              className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#15803d] px-3.5 py-2 text-xs font-bold text-white shadow-md hover:bg-[#166534]"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              {locLoading ? 'Locating…' : 'Use My Location'}
            </button>
          </div>
        )}

        {/* Nearby Available Clinicians List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Nearby Clinicians ({matchingProfessionals.length})
            </span>
            {hasCoords && activeRoute?.durationMin != null && displayProfessional && (
              <span className="text-xs font-bold text-emerald-700">
                {activeRoute.distanceKm} km · ~{activeRoute.durationMin} min (ETA {etaLabel})
              </span>
            )}
          </div>

          {matchingProfessionals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              No matching clinicians found. Try clearing your filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden max-h-80 overflow-y-auto">
              {matchingProfessionals.map((p) => {
                const isSelected = String(bookingForm.professional_id) === String(p.id)
                const isActiveTarget = isSelected && hasCoords && activeRoute
                const rowDist = isActiveTarget ? activeRoute.distanceKm : p._distanceKm
                const rowEta = isActiveTarget ? activeRoute.durationMin : p._etaMin
                const price = resolveClinicianPrice(p, selectedService)
                const displayName = formatProfessionalName(p)

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setBookingForm((prev) => ({
                        ...prev,
                        professional_id: String(p.id),
                      }))
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition ${
                      isSelected
                        ? 'bg-emerald-50/90 ring-1 ring-inset ring-emerald-500'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                          isSelected
                            ? 'bg-emerald-700 text-white'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {isSelected ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          displayName[0]?.toUpperCase() || 'C'
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {displayName}
                        </p>
                        <p className="truncate text-xs font-medium text-emerald-700">
                          {p.profession || p.specialization || 'Healthcare Clinician'}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {rowDist !== null ? `${rowDist} km` : 'Nearby'}
                          {rowEta ? ` · ~${rowEta} min` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-sm font-extrabold text-slate-900">
                        ₦{Number(price.amount).toLocaleString()}
                        {price.unit && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            {price.unit}
                          </span>
                        )}
                      </p>
                      <span
                        className={`text-[10px] font-bold ${
                          isSelected ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {bookingErrors.professional_id && (
            <p className="text-xs text-red-600" role="alert">
              {bookingErrors.professional_id[0]}
            </p>
          )}
        </div>

        {/* Confirmation & Payment Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowPaymentModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              <CreditCard className="h-4 w-4 text-emerald-700" />
              <span>{getPaymentMethodLabel(paymentMethod)}</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {selectedProfessional && selectedPrice && (
              <div className="text-right">
                <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
                  {formatProfessionalName(selectedProfessional)}
                </p>
                <p className="text-sm font-extrabold text-slate-900">
                  ₦{Number(selectedPrice.amount).toLocaleString()}
                  {selectedPrice.unit}
                </p>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-[#15803d] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? 'Requesting Visit…'
              : selectedPrice
              ? `Book Visit · ₦${Number(selectedPrice.amount).toLocaleString()}${selectedPrice.unit}`
              : 'Book Visit'}
          </button>
        </div>
      </form>

      {/* SCREEN 3 — PAYMENT METHOD MODAL */}
      <PaymentMethodModal
        isOpen={showPaymentModal}
        selectedMethod={paymentMethod}
        onSelectMethod={setPaymentMethod}
        onClose={() => setShowPaymentModal(false)}
        walletBalance={user?.wallet_balance ?? 0}
      />
    </div>
  )
}