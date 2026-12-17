import { useState, useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { MapPin, Navigation, LocateFixed, Search, Phone } from 'lucide-react'
import StatusBadge from '../../../components/common/StatusBadge.jsx'
import {
  enrichProfessionalsWithProximity,
  formatEtaFromMinutes,
  getMapTileConfig,
  getRoadRoute,
  isValidCoords,
  lookupStreetAddress,
  resolveProfessionalOrigin,
  toValidNumber,
} from '../../../utils/location.js'
import {
  formatProfessionalName,
  getProfessionSuggestions,
  matchesProfessionQuery,
} from '../../../utils/professions.js'

const DEFAULT_CENTER = [9.0765, 7.3986]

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

function FitRouteBounds({ points, fallbackCenter, recenterSignal }) {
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
  }, [map, points, fallbackCenter, recenterSignal])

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

export default function BookVisitTab({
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
}) {
  const [locStatus, setLocStatus] = useState(null)
  const [locLoading, setLocLoading] = useState(false)
  const [routeInfo, setRouteInfo] = useState(null)
  const [etaLabel, setEtaLabel] = useState('—')
  const [recenterSignal, setRecenterSignal] = useState(0)
  const [landmarkNote, setLandmarkNote] = useState('')
  const [profQuery, setProfQuery] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [minDateTime] = useState(() =>
    new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16)
  )
  const lookupSeqRef = useRef(0)

  const lat = toValidNumber(bookingForm.latitude)
  const lng = toValidNumber(bookingForm.longitude)
  const hasCoords = isValidCoords(lat, lng)

  const rankedProfessionals = useMemo(
    () => enrichProfessionalsWithProximity(professionals, hasCoords ? { lat, lng } : null),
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
    let active = true
    if (!hasCoords || !originInfo) {
      return () => {
        active = false
      }
    }

    getRoadRoute(originInfo.lat, originInfo.lng, lat, lng).then((res) => {
      if (!active) return
      setRouteInfo(res)
      setEtaLabel(formatEtaFromMinutes(res.durationMin))
    })

    return () => {
      active = false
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
        text: 'Pin saved. Enter your street or nearest landmark below.',
      })
    }
  }

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocStatus({ type: 'err', text: 'Geolocation is not supported in this browser.' })
      return
    }

    setLocLoading(true)
    setLocStatus({ type: 'info', text: 'Detecting your location…' })

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await updatePinAndLookupAddress(pos.coords.latitude, pos.coords.longitude)
        setLocLoading(false)
      },
      (err) => {
        setLocLoading(false)
        setLocStatus({
          type: 'err',
          text:
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied. Tap the map to drop your pin.'
              : 'Could not detect GPS. Tap the map to drop your pin.',
        })
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (landmarkNote.trim()) {
      setBookingForm((prev) => ({
        ...prev,
        notes: [prev.notes, `Landmark: ${landmarkNote.trim()}`]
          .filter(Boolean)
          .join(' | '),
      }))
    }
    onSubmit(e)
  }

  const activeRoute = hasCoords && originInfo ? routeInfo : null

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

  if (bookingSuccess) {
    const isPaying = payingBookingId === bookingSuccess.id
    const bookedService = services.find(
      (s) => String(s.id) === String(bookingSuccess.service_id || bookingForm.service_id)
    )
    const displayAmount =
      bookingSuccess.total_amount ||
      bookingSuccess.amount ||
      bookedService?.base_price ||
      15000

    return (
      <div className="p-8 sm:p-12 text-center rounded-3xl bg-white border border-cw-border shadow-sm space-y-4 max-w-2xl mx-auto">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl font-bold mx-auto">
          ✓
        </div>
        <h2 className="text-2xl font-extrabold text-cw-heading">
          Home Visit Request Submitted!
        </h2>
        <p className="text-sm text-cw-muted max-w-md mx-auto leading-relaxed">
          Reference <strong>#{bookingSuccess.id}</strong> ·{' '}
          <strong className="text-cw-heading">
            ₦{Number(displayAmount).toLocaleString()}
          </strong>
        </p>
        <div className="pt-1">
          <StatusBadge status={bookingSuccess.status || 'pending'} />
        </div>
        <div className="pt-4 flex flex-wrap justify-center gap-3">
          {onPayEscrow && bookingSuccess.id && (
            <button
              type="button"
              onClick={() => onPayEscrow(bookingSuccess.id)}
              disabled={isPaying}
              className="px-6 py-2.5 rounded-full text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 shadow-sm transition"
            >
              {isPaying
                ? 'Redirecting to Paystack…'
                : `Pay ₦${Number(displayAmount).toLocaleString()} Escrow`}
            </button>
          )}
          <button
            type="button"
            onClick={onGoToBookings}
            className="px-6 py-2.5 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-sm transition"
          >
            View My Bookings →
          </button>
          <button
            type="button"
            onClick={onResetSuccess}
            className="px-6 py-2.5 rounded-full text-xs font-semibold border border-cw-border bg-white text-cw-heading hover:bg-cw-bg-soft transition"
          >
            Book Another
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
          Book a Home Visit
        </h1>
        <p className="text-xs sm:text-sm text-cw-muted mt-0.5">
          Pin your location, pick a nearby clinician, and book.
        </p>
      </header>

      <form onSubmit={handleFormSubmit} noValidate>
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md">
          {/* Full-width clean Uber-style Map */}
          <div className="relative h-72 sm:h-80 w-full bg-slate-100">
            <MapContainer
              center={hasCoords ? [lat, lng] : fallbackCenter}
              zoom={hasCoords ? 15 : 13}
              className="h-full w-full z-0"
              scrollWheelZoom
              zoomControl={false}
            >
              <TileLayer {...getMapTileConfig()} />
              <FitRouteBounds
                points={boundsPoints}
                fallbackCenter={fallbackCenter}
                recenterSignal={recenterSignal}
              />
              <ClickToPick onPick={(pLat, pLng) => updatePinAndLookupAddress(pLat, pLng)} />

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

            {/* Compact Use My Location + Recenter */}
            <div className="absolute bottom-6 right-3.5 z-10 flex items-center gap-2">
              {hasCoords && (
                <button
                  type="button"
                  onClick={() => setRecenterSignal((s) => s + 1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-800 shadow-md hover:bg-slate-50"
                  title="Recenter map"
                  aria-label="Recenter map"
                >
                  <Navigation className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locLoading}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#15803d] px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#166534] disabled:opacity-60"
              >
                <LocateFixed className="h-4 w-4" />
                {locLoading ? 'Locating…' : 'Use My Location'}
              </button>
            </div>
          </div>

          {/* Clean Uber-style Bottom Sheet */}
          <div className="relative z-20 -mt-4 rounded-t-3xl bg-white px-5 pb-6 pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] space-y-5">
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-200" />

            {/* 1. Location & Landmark */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="address"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                  Location / Address *
                </label>
                <input
                  id="address"
                  type="text"
                  required
                  value={bookingForm.address}
                  onChange={(e) =>
                    setBookingForm({ ...bookingForm, address: e.target.value })
                  }
                  placeholder="Street, estate, or tap map to pin"
                  className="w-full rounded-xl border border-cw-border bg-white px-3.5 py-2.5 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
                />
                {bookingErrors.address && (
                  <p className="mt-1 text-xs text-red-600" role="alert">
                    {bookingErrors.address[0]}
                  </p>
                )}
                {locStatus && (
                  <p
                    className={`mt-1 text-xs ${
                      locStatus.type === 'err'
                        ? 'text-red-600'
                        : locStatus.type === 'ok'
                        ? 'text-emerald-700'
                        : 'text-cw-muted'
                    }`}
                  >
                    {locStatus.text}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="landmark"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Landmark / Gate Note (optional)
                </label>
                <input
                  id="landmark"
                  type="text"
                  value={landmarkNote}
                  onChange={(e) => setLandmarkNote(e.target.value)}
                  placeholder="e.g. Yellow gate beside pharmacy"
                  className="w-full rounded-xl border border-cw-border bg-white px-3.5 py-2.5 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
                />
              </div>
            </div>

            {/* 2. Predictive Profession / Symptom Search + Nearby Clinicians */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="prof_search"
                  className="text-xs font-bold text-slate-700"
                >
                  Choose Clinician *
                </label>
                {hasCoords && activeRoute?.durationMin != null && displayProfessional && (
                  <span className="text-xs font-bold text-emerald-700">
                    {activeRoute.distanceKm} km · ~{activeRoute.durationMin} min (ETA {etaLabel})
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="prof_search"
                  type="text"
                  value={profQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  onChange={(e) => {
                    setProfQuery(e.target.value)
                    setShowSuggestions(true)
                  }}
                  placeholder="Type profession or symptom (e.g. Nurse, Midwife, back pain, blood test)…"
                  className="w-full rounded-xl border border-cw-border bg-slate-50/70 pl-10 pr-4 py-2.5 text-sm text-cw-heading focus:border-cw-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
                />
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg">
                    {suggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          setProfQuery(sug)
                          setShowSuggestions(false)
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <span>{sug}</span>
                        <span className="text-[10px] text-slate-400">Filter nearby</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {matchingProfessionals.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No matching clinicians found. Try clearing your search.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
                  {matchingProfessionals.map((p) => {
                    const isSelected = String(bookingForm.professional_id) === String(p.id)
                    const isActiveTarget =
                      isSelected && hasCoords && activeRoute
                    const cardDist = isActiveTarget ? activeRoute.distanceKm : p._distanceKm
                    const cardEta = isActiveTarget ? activeRoute.durationMin : p._etaMin

                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setBookingForm((prev) => ({
                            ...prev,
                            professional_id: String(p.id),
                          }))
                        }
                        className={`rounded-2xl border p-3 text-left transition ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-200'
                            : 'border-slate-200 bg-white hover:border-emerald-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-slate-900">
                            {formatProfessionalName(p)}
                          </span>
                          {cardDist !== null && (
                            <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              {cardDist} km
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs font-medium text-emerald-700 mt-0.5">
                          {p.profession || p.specialization || 'Healthcare Clinician'}
                        </p>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{cardEta ? `~${cardEta} min away` : 'Available'}</span>
                          {p.hourly_rate ? (
                            <span className="font-semibold text-slate-700">
                              ₦{Number(p.hourly_rate).toLocaleString()}/hr
                            </span>
                          ) : null}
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

            {/* 3. Visit Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-slate-100">
              <div>
                <label
                  htmlFor="service_id"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Service (optional)
                </label>
                <select
                  id="service_id"
                  value={bookingForm.service_id}
                  onChange={(e) =>
                    setBookingForm({ ...bookingForm, service_id: e.target.value })
                  }
                  className="w-full rounded-xl border border-cw-border bg-white px-3 py-2.5 text-sm text-cw-heading focus:border-cw-primary focus:outline-none"
                >
                  <option value="">Any service…</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name || s.title}
                      {s.base_price ? ` — ₦${Number(s.base_price).toLocaleString()}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="scheduled_at"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Date &amp; Time *
                </label>
                <input
                  id="scheduled_at"
                  type="datetime-local"
                  required
                  min={minDateTime}
                  value={bookingForm.scheduled_at}
                  onChange={(e) =>
                    setBookingForm({ ...bookingForm, scheduled_at: e.target.value })
                  }
                  className="w-full rounded-xl border border-cw-border bg-white px-3 py-2.5 text-sm text-cw-heading focus:border-cw-primary focus:outline-none"
                />
                {bookingErrors.scheduled_at && (
                  <p className="mt-1 text-xs text-red-600" role="alert">
                    {bookingErrors.scheduled_at[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="patient_name"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Patient Name *
                </label>
                <input
                  id="patient_name"
                  type="text"
                  required
                  value={bookingForm.patient_name}
                  onChange={(e) =>
                    setBookingForm({ ...bookingForm, patient_name: e.target.value })
                  }
                  placeholder="Full name"
                  className="w-full rounded-xl border border-cw-border bg-white px-3 py-2.5 text-sm text-cw-heading focus:border-cw-primary focus:outline-none"
                />
                {bookingErrors.patient_name && (
                  <p className="mt-1 text-xs text-red-600" role="alert">
                    {bookingErrors.patient_name[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="patient_phone"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Phone *
                </label>
                <input
                  id="patient_phone"
                  type="tel"
                  required
                  value={bookingForm.patient_phone}
                  onChange={(e) =>
                    setBookingForm({ ...bookingForm, patient_phone: e.target.value })
                  }
                  placeholder="+234 800 000 0000"
                  className="w-full rounded-xl border border-cw-border bg-white px-3 py-2.5 text-sm text-cw-heading focus:border-cw-primary focus:outline-none"
                />
                {bookingErrors.patient_phone && (
                  <p className="mt-1 text-xs text-red-600" role="alert">
                    {bookingErrors.patient_phone[0]}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="concern_description"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                Symptoms / Reason for Visit *
              </label>
              <textarea
                id="concern_description"
                required
                rows={2}
                value={bookingForm.concern_description}
                onChange={(e) =>
                  setBookingForm({
                    ...bookingForm,
                    concern_description: e.target.value,
                  })
                }
                placeholder="Briefly describe symptoms or care needed…"
                className="w-full resize-y rounded-xl border border-cw-border bg-white px-3.5 py-2.5 text-sm text-cw-heading focus:border-cw-primary focus:outline-none"
              />
              {bookingErrors.concern_description && (
                <p className="mt-1 text-xs text-red-600" role="alert">
                  {bookingErrors.concern_description[0]}
                </p>
              )}
            </div>

            {/* 4. Single Primary CTA + Optional Call */}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-full bg-[#15803d] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Booking Visit…' : 'Book Visit'}
              </button>
              {selectedProfessional?.phone && (
                <a
                  href={`tel:${selectedProfessional.phone}`}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  title={`Call ${formatProfessionalName(selectedProfessional)}`}
                  aria-label="Call clinician"
                >
                  <Phone className="h-5 w-5" />
                </a>
              )}
            </div>
          </div>
        </section>
      </form>
    </div>
  )
}