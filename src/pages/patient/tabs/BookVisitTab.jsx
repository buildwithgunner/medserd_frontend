import { useState, useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { MapPin, Navigation, Clock, LocateFixed, Search, Stethoscope, Sparkles } from 'lucide-react'
import StatusBadge from '../../../components/common/StatusBadge.jsx'
import {
  enrichProfessionalsWithProximity,
  formatEtaFromMinutes,
  getRoadRoute,
  isValidCoords,
  lookupStreetAddress,
  resolveProfessionalOrigin,
  toValidNumber,
} from '../../../utils/location.js'

const DEFAULT_HUB = {
  lat: 9.0765,
  lng: 7.3986,
  label: 'Service Base (Abuja Hub)',
  sourceType: 'hub',
}

const originIcon = L.divIcon({
  className: '',
  html: `<div style="background:#0f172a;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25)">Start</div>`,
  iconSize: [48, 26],
  iconAnchor: [24, 13],
})

const homePinIcon = L.divIcon({
  className: '',
  html: `<div style="background:#ea580c;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25)">Home Pin</div>`,
  iconSize: [74, 26],
  iconAnchor: [37, 13],
})

function FitRouteBounds({ points, fallbackCenter, showMap }) {
  const map = useMap()

  useEffect(() => {
    if (!showMap) return
    const timer = setTimeout(() => {
      map.invalidateSize()
      if (points.length >= 2) {
        map.fitBounds(points, { padding: [40, 40], maxZoom: 15 })
      } else if (points.length === 1) {
        map.setView(points[0], 15)
      } else if (fallbackCenter) {
        map.setView(fallbackCenter, 12)
      }
    }, 100)
    return () => clearTimeout(timer)
  }, [map, points, fallbackCenter, showMap])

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

function resolveOriginInfo(selectedProfessional, nearestProfessional) {
  if (selectedProfessional) {
    if (selectedProfessional._origin) return selectedProfessional._origin
    const resolved = resolveProfessionalOrigin(selectedProfessional)
    if (resolved) return resolved
    return null
  }

  if (nearestProfessional) {
    if (nearestProfessional._origin) return nearestProfessional._origin
    const resolved = resolveProfessionalOrigin(nearestProfessional)
    if (resolved) return resolved
  }

  return DEFAULT_HUB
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
  const [showMap, setShowMap] = useState(true)
  const [locStatus, setLocStatus] = useState(null)
  const [locLoading, setLocLoading] = useState(false)
  const [geocoding, setGeocoding] = useState(false)
  const [routeInfo, setRouteInfo] = useState(null)
  const [etaLabel, setEtaLabel] = useState('—')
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

  const selectedProfessional = useMemo(
    () =>
      rankedProfessionals.find(
        (p) => String(p.id) === String(bookingForm.professional_id)
      ) || null,
    [rankedProfessionals, bookingForm.professional_id]
  )

  const nearestProfessional = rankedProfessionals[0] || null

  const selectedService = useMemo(
    () =>
      services.find((s) => String(s.id) === String(bookingForm.service_id)) ||
      null,
    [services, bookingForm.service_id]
  )

  const originInfo = useMemo(
    () => resolveOriginInfo(selectedProfessional, nearestProfessional),
    [selectedProfessional, nearestProfessional]
  )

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

  const updatePinAndLookupAddress = async (newLat, newLng, prefixMsg = '') => {
    const seq = ++lookupSeqRef.current
    const fixedLat = Number(newLat.toFixed(6))
    const fixedLng = Number(newLng.toFixed(6))

    setBookingForm((prev) => ({
      ...prev,
      latitude: fixedLat,
      longitude: fixedLng,
    }))
    setLocStatus({
      type: 'info',
      text: `${prefixMsg ? `${prefixMsg} ` : ''}Looking up street address…`,
    })

    const resolvedAddress = await lookupStreetAddress(fixedLat, fixedLng)
    if (seq !== lookupSeqRef.current) return

    if (resolvedAddress) {
      setBookingForm((prev) => ({
        ...prev,
        address: resolvedAddress,
      }))
      setLocStatus({
        type: 'ok',
        text: `${prefixMsg ? `${prefixMsg} ` : ''}Street address updated. Edit below to add gate, flat, or landmark cues.`,
      })
    } else {
      setLocStatus({
        type: 'ok',
        text: `${prefixMsg ? `${prefixMsg} ` : ''}Pin saved. Type or refine your street & landmark below.`,
      })
    }
  }

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocStatus({
        type: 'err',
        text: 'Geolocation is not supported in this browser.',
      })
      return
    }

    setLocLoading(true)
    setLocStatus({ type: 'info', text: 'Detecting your current GPS location…' })
    setShowMap(true)

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const gLat = pos.coords.latitude
        const gLng = pos.coords.longitude
        const accuracy = Math.round(pos.coords.accuracy || 0)

        await updatePinAndLookupAddress(
          gLat,
          gLng,
          `GPS pinned (±${accuracy}m accuracy).`
        )
        setLocLoading(false)
      },
      (err) => {
        setLocLoading(false)
        setLocStatus({
          type: 'err',
          text:
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied. Type your address or click the map to drop a pin.'
              : 'Could not get GPS signal. Type your address or click the map to drop a pin.',
        })
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    )
  }

  const handleLocateAddress = async () => {
    const query = (bookingForm.address || '').trim()
    if (!query) {
      setLocStatus({ type: 'err', text: 'Enter an address or landmark first.' })
      return
    }

    setGeocoding(true)
    setLocStatus({ type: 'info', text: 'Searching location on map…' })
    setShowMap(true)

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(
        query
      )}`
      const res = await fetch(url, {
        headers: { 'Accept-Language': 'en' },
      })
      const results = res.ok ? await res.json() : []

      if (Array.isArray(results) && results.length > 0) {
        const foundLat = Number(results[0].lat)
        const foundLng = Number(results[0].lon)
        setBookingForm((prev) => ({
          ...prev,
          latitude: Number(foundLat.toFixed(6)),
          longitude: Number(foundLng.toFixed(6)),
        }))
        setLocStatus({
          type: 'ok',
          text: 'Pin placed from address search. Drag the Home Pin if you need an exact entrance spot.',
        })
      } else {
        setLocStatus({
          type: 'err',
          text: 'Address not found on map. Click directly on the map to drop your Home Pin.',
        })
      }
    } catch {
      setLocStatus({
        type: 'err',
        text: 'Map lookup failed. Click on the map to set your Home Pin manually.',
      })
    } finally {
      setGeocoding(false)
    }
  }

  const activeRoute = hasCoords && originInfo ? routeInfo : null
  const activeEta = hasCoords && originInfo ? etaLabel : '—'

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
    () =>
      originInfo
        ? [originInfo.lat, originInfo.lng]
        : [DEFAULT_HUB.lat, DEFAULT_HUB.lng],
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
      <div className="p-8 sm:p-12 text-center rounded-3xl bg-white border border-cw-border shadow-sm space-y-4 max-w-3xl mx-auto">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl font-bold mx-auto">
          ✓
        </div>
        <h2 className="text-2xl font-extrabold text-cw-heading">
          Home Visit Request Submitted!
        </h2>
        <p className="text-sm text-cw-muted max-w-md mx-auto leading-relaxed">
          Your visit request has been recorded with reference{' '}
          <strong>#{bookingSuccess.id}</strong>. Complete your escrow payment of{' '}
          <strong className="text-cw-heading">
            ₦{Number(displayAmount).toLocaleString()}
          </strong>{' '}
          now to lock in your appointment.
        </p>
        <div className="pt-2">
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
                : `Pay ₦${Number(displayAmount).toLocaleString()} to Secure Escrow 🔒`}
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
            Request Another Visit
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
          Request a Home Medical Visit
        </h1>
        <p className="text-sm text-cw-muted mt-1">
          Pin your location to see nearby clinicians, live route &amp; ETA, then confirm your visit request.
        </p>
      </header>

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {/* TOP BOLT-STYLE ROUTE & LOCATION CARD */}
        <section className="overflow-hidden rounded-3xl border border-cw-border bg-white shadow-sm">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-50 text-orange-600">
                <Navigation className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Dispatch Route &amp; Home Pin
                </h2>
                <p className="text-[11px] text-slate-500">
                  {originInfo ? (
                    <>
                      From: <span className="font-semibold text-slate-700">{originInfo.label}</span> → To:{' '}
                    </>
                  ) : (
                    <>Destination: </>
                  )}
                  <span className="font-semibold text-orange-600">
                    {hasCoords ? 'Your Home Pin' : 'Tap map or Use Current Location'}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locLoading}
                className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-[11px] font-bold text-orange-700 hover:bg-orange-100 disabled:opacity-60"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {locLoading ? 'Getting GPS…' : 'Use Current Location'}
              </button>
              <button
                type="button"
                onClick={handleLocateAddress}
                disabled={geocoding}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
              >
                <Search className="h-3.5 w-3.5" />
                {geocoding ? 'Locating…' : 'Find on Map'}
              </button>
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className="rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                {showMap ? 'Hide Map' : 'Show Map'}
              </button>
            </div>
          </div>

          {/* Interactive Route Map */}
          {showMap && (
            <div className="relative h-64 sm:h-72 w-full bg-slate-100">
              <MapContainer
                center={hasCoords ? [lat, lng] : fallbackCenter}
                zoom={hasCoords ? 14 : 12}
                className="h-full w-full z-0"
                scrollWheelZoom
              >
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <FitRouteBounds
                  points={boundsPoints}
                  fallbackCenter={fallbackCenter}
                  showMap={showMap}
                />
                <ClickToPick
                  onPick={(pLat, pLng) =>
                    updatePinAndLookupAddress(pLat, pLng, 'Home Pin placed.')
                  }
                />

                {/* Origin Marker (Clinician / Service Base) */}
                {originInfo && (
                  <Marker position={[originInfo.lat, originInfo.lng]} icon={originIcon}>
                    <Popup>
                      <strong>{originInfo.label}</strong>
                      <br />
                      Dispatch origin
                    </Popup>
                  </Marker>
                )}

                {/* Destination Marker (Patient Home Pin) */}
                {hasCoords && (
                  <Marker
                    position={[lat, lng]}
                    icon={homePinIcon}
                    draggable
                    eventHandlers={{
                      dragend(e) {
                        const markerPos = e.target.getLatLng()
                        updatePinAndLookupAddress(
                          markerPos.lat,
                          markerPos.lng,
                          'Home Pin moved.'
                        )
                      },
                    }}
                  >
                    <Popup>{bookingForm.address || 'Your pinned location'}</Popup>
                  </Marker>
                )}

                {/* Route Line */}
                {hasCoords && originInfo && activeRoute?.coordinates?.length > 1 && (
                  <Polyline
                    positions={activeRoute.coordinates}
                    pathOptions={{
                      color: '#ea580c',
                      weight: 5,
                      opacity: 0.9,
                      dashArray: activeRoute.isFallback ? '8 8' : undefined,
                    }}
                  />
                )}
              </MapContainer>
            </div>
          )}

          {/* Route/ETA Strip + Proximity Clinician Quick-Pick + Address Input */}
          <div className="space-y-4 p-5">
            {originInfo && hasCoords && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-800">
                  <span>~{activeRoute?.distanceKm ?? '—'} km</span>
                  <span>•</span>
                  <span>~{activeRoute?.durationMin ?? '—'} min est. travel</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-orange-700">
                    <Clock className="h-3.5 w-3.5" />
                    ETA {activeEta}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-600">
                  Pin: {lat.toFixed(5)}, {lng.toFixed(5)}
                </span>
              </div>
            )}

            {/* Nearby Clinicians Quick-Pick Strip */}
            {rankedProfessionals.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                    {hasCoords
                      ? 'Closest Approved Clinicians to Your Pin'
                      : 'Available Approved Clinicians'}
                  </span>
                  <span className="text-[11px] text-slate-400">Tap to select</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {rankedProfessionals.slice(0, 3).map((p) => {
                    const isSelected = String(bookingForm.professional_id) === String(p.id)
                    const areaName = (p.serviceAreas || p.service_areas || [])[0]?.name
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
                        className={`rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-200'
                            : 'border-slate-200 bg-slate-50/60 hover:border-emerald-400 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-slate-900">{p.name}</span>
                          {p._distanceKm !== null && (
                            <span className="shrink-0 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                              {p._distanceKm} km
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] font-medium text-emerald-700 mt-0.5">
                          {p.specialization || p.profession || 'Clinician'}
                        </p>
                        <p className="truncate text-[10px] text-slate-500 mt-0.5">
                          {p._etaMin ? `~${p._etaMin} min ETA` : areaName || 'Available'}
                          {areaName && p._etaMin ? ` · ${areaName}` : ''}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="address"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cw-heading"
              >
                <MapPin className="h-3.5 w-3.5 text-orange-600" />
                Visit Street Address &amp; Landmark Notes *
              </label>
              <input
                id="address"
                type="text"
                required
                value={bookingForm.address}
                onChange={(e) =>
                  setBookingForm({ ...bookingForm, address: e.target.value })
                }
                placeholder="Street name, house/flat number, compound, gate or nearest landmark"
                className="w-full rounded-xl border border-cw-border bg-white px-4 py-3 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Click the map or drag the orange Home Pin to adjust. Edit the address above to add gate, flat, or compound landmark cues for the clinician.
              </p>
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
          </div>
        </section>

        {/* BOTTOM BOOKING DETAILS + SUMMARY + PRIMARY ACTION CARD */}
        <section className="space-y-5 rounded-3xl border border-cw-border bg-white p-5 sm:p-7 shadow-sm">
          {/* Professional + Service */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="professional_id"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-cw-heading"
              >
                Assigned Professional *
              </label>
              <select
                id="professional_id"
                required
                value={bookingForm.professional_id}
                onChange={(e) =>
                  setBookingForm({ ...bookingForm, professional_id: e.target.value })
                }
                className="w-full rounded-xl border border-cw-border bg-white px-4 py-3 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
              >
                <option value="">
                  {rankedProfessionals.length > 0
                    ? 'Select an approved clinician…'
                    : 'No approved clinicians available right now'}
                </option>
                {rankedProfessionals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.specialization || p.profession || 'Clinician'}
                    {p._distanceKm !== null ? ` · ${p._distanceKm} km (~${p._etaMin} min)` : ''}
                    {p.hourly_rate
                      ? ` (₦${Number(p.hourly_rate).toLocaleString()}/hr)`
                      : ''}
                  </option>
                ))}
              </select>
              {bookingErrors.professional_id && (
                <p className="mt-1 text-xs text-red-600" role="alert">
                  {bookingErrors.professional_id[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="service_id"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-cw-heading"
              >
                Medical Service / Category
              </label>
              <select
                id="service_id"
                value={bookingForm.service_id}
                onChange={(e) =>
                  setBookingForm({ ...bookingForm, service_id: e.target.value })
                }
                className="w-full rounded-xl border border-cw-border bg-white px-4 py-3 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
              >
                <option value="">Select a category (optional)…</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name || s.title}
                    {s.base_price
                      ? ` — ₦${Number(s.base_price).toLocaleString()}`
                      : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date & Time + Patient Details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="scheduled_at"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-cw-heading"
              >
                Preferred Date &amp; Time *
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
                className="w-full rounded-xl border border-cw-border bg-white px-4 py-3 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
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
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-cw-heading"
              >
                Patient Full Name *
              </label>
              <input
                id="patient_name"
                type="text"
                required
                value={bookingForm.patient_name}
                onChange={(e) =>
                  setBookingForm({ ...bookingForm, patient_name: e.target.value })
                }
                placeholder="e.g. John Doe"
                className="w-full rounded-xl border border-cw-border bg-white px-4 py-3 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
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
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-cw-heading"
              >
                Contact Phone Number *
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
                className="w-full rounded-xl border border-cw-border bg-white px-4 py-3 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
              />
              {bookingErrors.patient_phone && (
                <p className="mt-1 text-xs text-red-600" role="alert">
                  {bookingErrors.patient_phone[0]}
                </p>
              )}
            </div>
          </div>

          {/* Concern description */}
          <div>
            <label
              htmlFor="concern_description"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-cw-heading"
            >
              Symptoms / Clinical Concern Description *
            </label>
            <textarea
              id="concern_description"
              required
              rows={3}
              value={bookingForm.concern_description}
              onChange={(e) =>
                setBookingForm({
                  ...bookingForm,
                  concern_description: e.target.value,
                })
              }
              placeholder="Please describe symptoms, duration, current medications, or requested nursing care…"
              className="w-full resize-y rounded-xl border border-cw-border bg-white px-4 py-3 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
            />
            {bookingErrors.concern_description && (
              <p className="mt-1 text-xs text-red-600" role="alert">
                {bookingErrors.concern_description[0]}
              </p>
            )}
          </div>

          {/* Bolt-style Booking Summary Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Stethoscope className="h-4 w-4 text-emerald-600" />
                Visit Summary
              </div>
              {selectedService?.base_price ? (
                <span className="text-sm font-extrabold text-emerald-700">
                  From ₦{Number(selectedService.base_price).toLocaleString()}
                </span>
              ) : selectedProfessional?.hourly_rate ? (
                <span className="text-sm font-extrabold text-emerald-700">
                  ₦{Number(selectedProfessional.hourly_rate).toLocaleString()}/hr
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-3">
              <div>
                <span className="block text-[10px] uppercase text-slate-400">Clinician</span>
                <span className="font-semibold text-slate-900">
                  {selectedProfessional
                    ? `${selectedProfessional.name} (${selectedProfessional.specialization})`
                    : 'Not selected yet'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-400">Route &amp; ETA</span>
                <span className="font-semibold text-slate-900">
                  {hasCoords && activeRoute
                    ? `~${activeRoute.distanceKm ?? '—'} km · ~${activeRoute.durationMin ?? '—'} min (ETA ${activeEta})`
                    : 'Drop Home Pin to preview'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-400">Destination</span>
                <span className="block truncate font-semibold text-slate-900">
                  {bookingForm.address || 'Address pending'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-cw-primary py-3.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-cw-primary-hover hover:shadow-lg active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Submitting Request…' : 'Submit Home Visit Request →'}
          </button>
        </section>
      </form>
    </div>
  )
}