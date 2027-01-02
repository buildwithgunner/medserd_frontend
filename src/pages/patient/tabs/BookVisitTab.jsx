import { useState, useEffect, useMemo, useRef } from 'react'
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
  Navigation,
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

const FALLBACK_VISIT_PRICE = 15000

const COMMON_CARE_REQUESTS = [
  { label: 'General Practitioner', sub: 'Fever, malaria, checkup' },
  { label: 'Nurse', sub: 'Wound care, IV drip, vitals' },
  { label: 'Midwife', sub: 'Maternity & newborn care' },
  { label: 'Physiotherapist', sub: 'Back pain, rehab, mobility' },
  { label: 'Medical Lab Scientist', sub: 'Home blood & sample tests' },
]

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

/**
 * Bolt-inspired route preview card for medical home visits.
 * Uses Leaflet with detailed OpenStreetMap/CARTO Voyager raster tiles
 * and real road geometry from getRoadRoute() — zero Mapbox API/token errors.
 */
function LiveRouteCard({
  patientLabel = 'Patient location',
  clinicianLabel = 'Medical practitioner',
  distanceKm = null,
  durationMin = null,
  etaLabel = '—',
  origin = null,      // patient { lat, lng }
  destination = null, // clinician { lat, lng }
  route = null,       // optional { coordinates: [lat, lng][] }
  onClose,
}) {
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const boundsRef = useRef(null)
  const [mapReady, setMapReady] = useState(false)

  const hasOrigin =
    Number.isFinite(origin?.lat) &&
    Number.isFinite(origin?.lng) &&
    !(Math.abs(origin.lat) < 0.0001 && Math.abs(origin.lng) < 0.0001)
  const hasDest =
    Number.isFinite(destination?.lat) &&
    Number.isFinite(destination?.lng) &&
    !(Math.abs(destination.lat) < 0.0001 && Math.abs(destination.lng) < 0.0001)
  const statusLabel = hasDest ? 'Estimated journey' : 'Confirming practitioner'

  const handleRecenter = () => {
    const map = mapRef.current
    if (!map) return
    if (boundsRef.current) {
      map.fitBounds(boundsRef.current, { padding: [48, 48], maxZoom: 16, animate: true })
    } else if (hasDest) {
      map.setView([destination.lat, destination.lng], 14, { animate: true })
    } else if (hasOrigin) {
      map.setView([origin.lat, origin.lng], 14, { animate: true })
    }
  }

  useEffect(() => {
    if (!hasOrigin || !mapContainerRef.current) {
      setMapReady(false)
      return
    }

    let cancelled = false
    let resizeObserver = null

    ;(async () => {
      try {
        const [{ default: L }] = await Promise.all([
          import('leaflet'),
          import('leaflet/dist/leaflet.css'),
        ])
        if (cancelled || !mapContainerRef.current) return

        const initialCenter = hasDest
          ? [destination.lat, destination.lng]
          : [origin.lat, origin.lng]

        const map = L.map(mapContainerRef.current, {
          center: initialCenter,
          zoom: 13,
          zoomControl: false,
          attributionControl: false,
        })

        const tileCfg = getMapTileConfig('voyager')
        L.tileLayer(tileCfg.url, {
          maxZoom: 19,
          attribution: tileCfg.attribution,
        }).addTo(map)

        const patientIcon = L.divIcon({
          className: '',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(16,185,129,0.28);"></span>
            <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#059669;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);"></span>
          </div>`,
        })

        L.marker([origin.lat, origin.lng], { icon: patientIcon }).addTo(map)

        const latLngs = [[origin.lat, origin.lng]]

        if (hasDest) {
          const clinicianIcon = L.divIcon({
            className: '',
            iconSize: [36, 44],
            iconAnchor: [18, 42],
            html: `<div style="display:flex;flex-direction:column;align-items:center;">
              <div style="width:34px;height:34px;border-radius:9999px;background:#059669;border:3px solid #fff;box-shadow:0 4px 10px rgba(5,150,105,0.4);display:flex;align-items:center;justify-content:center;color:#fff;font-size:15px;">🩺</div>
              <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:9px solid #059669;margin-top:-2px;"></div>
            </div>`,
          })

          L.marker([destination.lat, destination.lng], { icon: clinicianIcon }).addTo(map)
          latLngs.push([destination.lat, destination.lng])

          const routeCoords =
            Array.isArray(route?.coordinates) && route.coordinates.length >= 2
              ? route.coordinates
              : [
                  [origin.lat, origin.lng],
                  [destination.lat, destination.lng],
                ]

          // Bolt-style road route: soft dark casing + vivid emerald stroke
          L.polyline(routeCoords, {
            color: '#064e3b',
            weight: 9,
            opacity: 0.25,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(map)

          L.polyline(routeCoords, {
            color: '#10b981',
            weight: 5,
            opacity: 0.98,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(map)

          const bounds = L.latLngBounds(routeCoords)
          bounds.extend([origin.lat, origin.lng])
          bounds.extend([destination.lat, destination.lng])

          const toR = (d) => (d * Math.PI) / 180
          const dLat = toR(destination.lat - origin.lat)
          const dLng = toR(destination.lng - origin.lng)
          const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toR(origin.lat)) *
              Math.cos(toR(destination.lat)) *
              Math.sin(dLng / 2) ** 2
          const approxKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

          if (Number.isFinite(approxKm) && approxKm <= 150) {
            boundsRef.current = bounds
            map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 })
          } else {
            boundsRef.current = null
            map.setView([destination.lat, destination.lng], 13)
          }
        } else {
          boundsRef.current = null
          map.setView([origin.lat, origin.lng], 14)
        }

        if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
          resizeObserver = new ResizeObserver(() => {
            if (mapRef.current) mapRef.current.invalidateSize()
          })
          resizeObserver.observe(mapContainerRef.current)
        }

        mapRef.current = map
        setMapReady(true)
      } catch {
        if (!cancelled) setMapReady(false)
      }
    })()

    return () => {
      cancelled = true
      if (resizeObserver) {
        resizeObserver.disconnect()
        resizeObserver = null
      }
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
  }, [
    hasOrigin,
    hasDest,
    origin?.lat,
    origin?.lng,
    destination?.lat,
    destination?.lng,
    route,
  ])

  return (
    <div className="relative z-0 isolate overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-lg">
      {/* Real Mapbox canvas */}
      <div
        ref={mapContainerRef}
        className={`absolute inset-0 h-full w-full transition-opacity ${
          mapReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Schematic grid fallback */}
      {!mapReady && (
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
      )}

      <div className="relative px-4 pt-4 pb-5 pointer-events-none">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-950/85 backdrop-blur border border-emerald-500/30 px-3 py-1.5">
            <Navigation className="h-3.5 w-3.5 text-emerald-400" />
            <span className="text-xs font-bold text-emerald-300">
              {distanceKm != null ? `${distanceKm} km` : '—'}
              {' · '}
              {durationMin != null ? `~${durationMin} min` : etaLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {mapReady && (
              <button
                type="button"
                onClick={handleRecenter}
                className="pointer-events-auto rounded-full bg-white/95 border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-800 shadow-sm hover:bg-white transition"
                aria-label="Center map on route"
              >
                Center Map
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white transition"
                aria-label="Close route preview"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Taller map area */}
        <div className="relative h-52 w-full mb-4">
          {!mapReady && (
            <svg
              viewBox="0 0 320 140"
              className="h-full w-full"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M40 110 C 90 110, 110 40, 160 40 C 210 40, 230 110, 280 110"
                stroke="#10b981"
                strokeWidth="8"
                strokeOpacity="0.15"
                strokeLinecap="round"
              />
              <path
                d="M40 110 C 90 110, 110 40, 160 40 C 210 40, 230 110, 280 110"
                stroke="#34d399"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="6 4"
                className="animate-[dash_1.2s_linear_infinite]"
              />
              <circle cx="40" cy="110" r="10" fill="#14532d" stroke="#34d399" strokeWidth="2.5" />
              <text x="40" y="114" textAnchor="middle" fontSize="10" fill="#fff">
                🩺
              </text>
              <circle cx="280" cy="110" r="10" fill="#15803d" stroke="#fff" strokeWidth="2.5" />
              <circle cx="280" cy="110" r="4" fill="#fff" />
            </svg>
          )}

          <div className="absolute left-0 bottom-0 right-0 flex justify-between px-1">
            <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 truncate max-w-[140px]">
              {clinicianLabel}
            </span>
            <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 truncate max-w-[140px] text-right">
              {patientLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-950/85 backdrop-blur border border-slate-800 px-3 py-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <p className="text-xs font-medium text-slate-200">
            {statusLabel} · ETA {etaLabel}
          </p>
        </div>
      </div>

      <style>{`
        @keyframes dash {
          to { stroke-dashoffset: -20; }
        }
      `}</style>
    </div>
  )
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
  onCancelRequest = null,
  /** Clinician passed from FindProfessionalsTab "Book Visit" */
  preselectedProfessional = null,
}) {
  // Start on Screen 2 if a clinician was preselected
  const [step, setStep] = useState(
    preselectedProfessional ? 'picker' : 'home'
  ) // 'home' | 'picker'
  const [scheduleLater, setScheduleLater] = useState(false)
  const [showRouteCard, setShowRouteCard] = useState(Boolean(preselectedProfessional))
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
  const appliedPreselectRef = useRef(null)

  // ── Requesting / fallback phase ──────────────────────────────────────────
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

  useEffect(() => {
    if (submitting) {
      setRequestPhase('searching')
      setShowRouteCard(false)
      requestTimeoutRef.current = setTimeout(() => {
        setRequestPhase('no_match')
      }, 25_000)
    } else {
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

  // ── Apply preselectedProfessional → jump to Screen 2 + select clinician ─
  useEffect(() => {
    if (!preselectedProfessional) return

    const id = String(preselectedProfessional.id ?? preselectedProfessional)
    // Avoid re-applying the same preselect on every render
    if (appliedPreselectRef.current === id) return
    appliedPreselectRef.current = id

    setStep('picker')
    setShowRouteCard(true)
    setBookingForm((prev) => ({
      ...prev,
      professional_id: id,
    }))

    // Seed profession filter if available so the list feels relevant
    const role =
      preselectedProfessional.profession ||
      preselectedProfessional.specialization ||
      ''
    if (role) setProfQuery(role)
  }, [preselectedProfessional, setBookingForm])

  // ── Clear selection + route card (full cleanup) ──────────────────────────
  const handleClearSelection = () => {
    setBookingForm((prev) => ({
      ...prev,
      professional_id: '',
    }))
    setShowRouteCard(false)
    setRouteInfo(null)
    setEtaLabel('—')
  }

  const handleBackToHome = () => {
    handleClearSelection()
    appliedPreselectRef.current = null
    setStep('home')
  }

  // Toggle select / unselect a clinician
  const handleSelectClinician = (clinicianId) => {
    const idStr = String(clinicianId)
    setBookingForm((prev) => {
      const currentlySelected = String(prev.professional_id) === idStr
      if (currentlySelected) {
        setShowRouteCard(false)
        setRouteInfo(null)
        setEtaLabel('—')
        return { ...prev, professional_id: '' }
      }
      setShowRouteCard(true)
      return { ...prev, professional_id: idStr }
    })
  }

  // ── Location / ranking ───────────────────────────────────────────────────
  const pinLat = toValidNumber(bookingForm?.latitude)
  const pinLng = toValidNumber(bookingForm?.longitude)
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

  // ── Auto-request GPS when user lands on the picker screen ───────────────
  useEffect(() => {
    if (step !== 'picker') return
    if (hasCoords) return
    if (!navigator.geolocation) return
    if (locLoading) return

    handleUseCurrentLocation()
  }, [step, hasCoords])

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
    const base = q
      ? rankedProfessionals.filter((p) => matchesProfessionQuery(p, q))
      : rankedProfessionals
    if (!hasCoords) return base
    return base
      .filter((p) => p._distanceKm == null || p._distanceKm <= 150)
      .sort((a, b) => (a._distanceKm ?? Infinity) - (b._distanceKm ?? Infinity))
  }, [rankedProfessionals, profQuery, hasCoords])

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
    if (!hasCoords || !originInfo || !selectedProfessional) {
      setRouteInfo(null)
      setEtaLabel('—')
      return
    }
    const controller = new AbortController()
    // Clear stale route/ETA immediately when practitioner or patient location changes
    setRouteInfo(null)
    setEtaLabel('—')

    getRoadRoute(originInfo.lat, originInfo.lng, lat, lng, {
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return
        setRouteInfo(res)
        setEtaLabel(formatEtaFromMinutes(res.durationMin))
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setRouteInfo(null)
        setEtaLabel('—')
      })

    return () => {
      controller.abort()
    }
  }, [hasCoords, originInfo, lat, lng, selectedProfessional])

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

  // ── GPS: no hang ─────────────────────────────────────────────────────────
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocLoading(false)
      setLocStatus({
        type: 'err',
        text: 'Geolocation is not supported in this browser. Enter your address manually.',
      })
      return
    }

    setLocLoading(true)
    setLocStatus({ type: 'info', text: 'Detecting GPS location…' })

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocStatus(null)
        setLocLoading(false)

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
      },
      (err) => {
        setLocLoading(false)
        setLocStatus({
          type: 'err',
          text:
            err.code === 1
              ? 'Location permission denied. Enter your address manually.'
              : err.code === 3
              ? 'GPS timed out. Enter your address or try again.'
              : 'Could not detect GPS location. Enter your address manually.',
        })
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60000,
      }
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
    setShowRouteCard(false)
    onSubmit(e)
  }

  const activeRoute = hasCoords && originInfo && selectedProfessional ? routeInfo : null
  const selectedPrice = selectedProfessional
    ? resolveClinicianPrice(selectedProfessional, selectedService)
    : null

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
  // SCREEN 1 — HOME / QUICK ENTRY  (strictly only when step === 'home')
  // =========================================================================
  if (step === 'home') {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <header className="pt-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            {firstName ? `Great to see you, ${firstName}.` : 'Great to see you.'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Request a verified clinician to your doorstep in minutes.
          </p>
        </header>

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
  // SCREEN 2 — VISIT LOCATION & NEARBY CLINICIANS  (step === 'picker')
  // =========================================================================
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBackToHome}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <span className="text-xs font-bold text-slate-500">
          Select location & clinician
        </span>
      </div>

      <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
        {/* Address + GPS row */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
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
              placeholder="Enter visit address or landmark"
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
          </div>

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

        {/* Uber/Bolt-style live route card (Mapbox + SVG fallback) */}
        {showRouteCard && selectedProfessional && (
          <LiveRouteCard
            patientLabel={bookingForm.address || 'Your location'}
            clinicianLabel={formatProfessionalName(selectedProfessional)}
            distanceKm={activeRoute?.distanceKm ?? selectedProfessional._distanceKm ?? null}
            durationMin={activeRoute?.durationMin ?? selectedProfessional._etaMin ?? null}
            etaLabel={etaLabel}
            origin={hasCoords ? { lat, lng } : null}
            destination={
              originInfo
                ? { lat: originInfo.lat, lng: originInfo.lng }
                : selectedProfessional.latitude != null && selectedProfessional.longitude != null
                ? {
                    lat: Number(selectedProfessional.latitude),
                    lng: Number(selectedProfessional.longitude),
                  }
                : null
            }
            route={activeRoute}
            onClose={() => setShowRouteCard(false)}
          />
        )}

        {/* Nearby Available Clinicians List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Nearby Clinicians ({matchingProfessionals.length})
            </span>
            {hasCoords && activeRoute?.durationMin != null && selectedProfessional && (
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
                    onClick={() => handleSelectClinician(p.id)}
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
                        {isSelected ? 'Selected · tap to clear' : 'Select'}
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
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <p className="text-[11px] text-slate-500 truncate max-w-[140px]">
                    {formatProfessionalName(selectedProfessional)}
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">
                    ₦{Number(selectedPrice.amount).toLocaleString()}
                    {selectedPrice.unit}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-800"
                  title="Clear selection"
                >
                  Clear
                </button>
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