import { useState, useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import {
  MapPin,
  Navigation,
  LocateFixed,
  Search,
  Stethoscope,
  Sparkles,
  ShieldCheck,
  MessageSquare,
  Phone,
} from 'lucide-react'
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

const DEFAULT_HUB = {
  lat: 9.0765,
  lng: 7.3986,
  label: 'Service Base (Abuja Hub)',
  sourceType: 'hub',
}

const originIcon = L.divIcon({
  className: '',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#ffffff;border:3px solid #14532d;box-shadow:0 4px 12px rgba(0,0,0,0.28);font-size:16px;">🩺</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
})

const homePinIcon = L.divIcon({
  className: '',
  html: `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:#15803d;color:#ffffff;padding:5px 10px;border-radius:10px;font-size:11px;font-weight:700;line-height:1.2;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.22);margin-bottom:6px;">
        <div>Visit here</div>
        <div style="font-size:10px;font-weight:500;opacity:0.92;">Drag or tap to edit</div>
      </div>
      <div style="width:18px;height:18px;border-radius:9999px;background:#ffffff;border:5px solid #15803d;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
})

function FitRouteBounds({ points, fallbackCenter, showMap, recenterSignal }) {
  const map = useMap()

  useEffect(() => {
    if (!showMap) return
    const timer = setTimeout(() => {
      map.invalidateSize()
      if (points.length >= 2) {
        map.fitBounds(points, { padding: [48, 48], maxZoom: 16 })
      } else if (points.length === 1) {
        map.setView(points[0], 16)
      } else if (fallbackCenter) {
        map.setView(fallbackCenter, 13)
      }
    }, 100)
    return () => clearTimeout(timer)
  }, [map, points, fallbackCenter, showMap, recenterSignal])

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
  const [recenterSignal, setRecenterSignal] = useState(0)
  const [landmarkNote, setLandmarkNote] = useState('')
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
  const displayProfessional = selectedProfessional || nearestProfessional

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
        text: `${prefixMsg ? `${prefixMsg} ` : ''}Location pinned. If your street isn't named on the map, add a nearby landmark or gate note below so your clinician can reach you and call for final directions.`,
      })
    } else {
      setLocStatus({
        type: 'ok',
        text: `${prefixMsg ? `${prefixMsg} ` : ''}GPS pin saved for an unmapped area. Add a nearby junction or landmark below—your clinician will drive close and call your phone for final directions.`,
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
          `GPS picked up (±${accuracy}m).`
        )
        setLocLoading(false)
      },
      (err) => {
        setLocLoading(false)
        setLocStatus({
          type: 'err',
          text:
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied. Tap the map to drop your pin or enter your nearest landmark.'
              : 'Could not get GPS signal. Tap the map to drop your pin or enter your nearest landmark.',
        })
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    )
  }

  const handleLocateAddress = async () => {
    const query = (bookingForm.address || '').trim()
    if (!query) {
      setLocStatus({ type: 'err', text: 'Enter an address or nearby landmark first.' })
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
          text: 'Pin placed near your search. Drag the green pin to fine-tune.',
        })
      } else {
        setLocStatus({
          type: 'err',
          text: 'Street not found on map (may be unmapped). Tap the map near your area to drop your pin and keep your phone reachable.',
        })
      }
    } catch {
      setLocStatus({
        type: 'err',
        text: 'Map lookup failed. Tap directly on the map to set your pin manually.',
      })
    } finally {
      setGeocoding(false)
    }
  }

  const handleFormSubmit = (e) => {
    if (landmarkNote.trim()) {
      setBookingForm((prev) => ({
        ...prev,
        notes: `Landmark: ${landmarkNote.trim()}`,
      }))
    }
    onSubmit(e)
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
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
            Request a Home Medical Visit
          </h1>
          <p className="text-sm text-cw-muted mt-1">
            Tap <strong>Use My Location</strong> or pin your area. If your street is unmapped, your clinician will drive close and call you for final directions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowMap((v) => !v)}
          className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          {showMap ? 'Hide Map' : 'Show Map'}
        </button>
      </header>

      <form onSubmit={handleFormSubmit} className="space-y-5" noValidate>
        {/* BOLT-STYLE MAP + OVERLAPPING BOTTOM SHEET */}
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md">
          {showMap && (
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
                  showMap={showMap}
                  recenterSignal={recenterSignal}
                />
                <ClickToPick
                  onPick={(pLat, pLng) =>
                    updatePinAndLookupAddress(pLat, pLng, 'Home Pin updated.')
                  }
                />

                {/* Origin Marker (Clinician / Service Base) */}
                {originInfo && (
                  <Marker position={[originInfo.lat, originInfo.lng]} icon={originIcon}>
                    <Popup>
                      <strong>{originInfo.label}</strong>
                      <br />
                      Clinician dispatch origin
                    </Popup>
                  </Marker>
                )}

                {/* Destination Marker (Patient Home Pin with Bolt-style green tooltip) */}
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

                {/* Dark Forest-Green Route Polyline */}
                {hasCoords && originInfo && activeRoute?.coordinates?.length > 1 && (
                  <Polyline
                    positions={activeRoute.coordinates}
                    pathOptions={{
                      color: '#14532d',
                      weight: 5,
                      opacity: 0.95,
                      dashArray: activeRoute.isFallback ? '8 8' : undefined,
                    }}
                  />
                )}
              </MapContainer>

              {/* Floating Bottom-Left Safety / Guidance Pill */}
              <div className="absolute bottom-6 left-3.5 z-10 flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-md">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                <span>{hasCoords ? 'Pin active' : 'Tap map or Use My Location'}</span>
              </div>

              {/* Floating Bottom-Right Use My Location / Recenter Button */}
              <div className="absolute bottom-6 right-3.5 z-10 flex items-center gap-2">
                {hasCoords && (
                  <button
                    type="button"
                    onClick={() => setRecenterSignal((s) => s + 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-800 shadow-md hover:bg-slate-50"
                    title="Recenter route"
                    aria-label="Recenter route"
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
          )}

          {/* Overlapping Bolt-style Bottom Sheet */}
          <div className="relative z-20 -mt-4 rounded-t-3xl bg-white px-5 pb-6 pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] space-y-5">
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-200" />

            {/* ETA + Clinician Avatar Row */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {hasCoords ? 'Clinician arrival in' : 'Select or pin your location'}
                </p>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                    {hasCoords && activeRoute?.durationMin != null
                      ? `${activeRoute.durationMin} min`
                      : 'Pin GPS'}
                  </span>
                  {hasCoords && activeRoute?.distanceKm != null && (
                    <span className="text-xs font-bold text-emerald-700">
                      {activeRoute.distanceKm} km · ETA {activeEta}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {displayProfessional
                    ? `${displayProfessional.name} · ${
                        displayProfessional.specialization || 'Approved Clinician'
                      }`
                    : 'Choose an approved clinician below'}
                </p>
              </div>

              {displayProfessional && (
                <div className="relative shrink-0">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-lg font-extrabold text-emerald-800 border-2 border-white shadow-md">
                    {displayProfessional.name?.[0]?.toUpperCase() || 'D'}
                  </div>
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white ring-2 ring-white">
                    ✓
                  </span>
                </div>
              )}
            </div>

            {/* Bolt-style Landmark/Pickup Notes Pill + Call Clinician (if available) */}
            <div className="flex items-center gap-2.5">
              <div className="flex flex-1 items-center gap-2.5 rounded-2xl bg-slate-100 px-3.5 py-2.5">
                <MessageSquare className="h-4 w-4 shrink-0 text-slate-500" />
                <input
                  type="text"
                  value={landmarkNote}
                  onChange={(e) => setLandmarkNote(e.target.value)}
                  placeholder="Any gate, compound, or landmark notes? (helps if area is unmapped)"
                  className="w-full bg-transparent text-xs font-medium text-slate-800 placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              {displayProfessional?.phone && (
                <a
                  href={`tel:${displayProfessional.phone}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition"
                  title={`Call ${displayProfessional.name}`}
                  aria-label="Call clinician"
                >
                  <Phone className="h-5 w-5" />
                </a>
              )}
            </div>

            {/* Street Address Input + Find on Map */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="address"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cw-heading"
                >
                  <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                  Visit Street / Nearest Landmark *
                </label>
                <button
                  type="button"
                  onClick={handleLocateAddress}
                  disabled={geocoding}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                >
                  <Search className="h-3 w-3" />
                  {geocoding ? 'Locating…' : 'Find on Map'}
                </button>
              </div>
              <input
                id="address"
                type="text"
                required
                value={bookingForm.address}
                onChange={(e) =>
                  setBookingForm({ ...bookingForm, address: e.target.value })
                }
                placeholder="Street name, junction, estate, house/flat number"
                className="w-full rounded-xl border border-cw-border bg-white px-4 py-3 text-sm text-cw-heading focus:border-cw-primary focus:outline-none focus:ring-2 focus:ring-cw-primary/20"
              />
              {bookingErrors.address && (
                <p className="mt-1 text-xs text-red-600" role="alert">
                  {bookingErrors.address[0]}
                </p>
              )}
              {locStatus && (
                <p
                  className={`mt-1.5 text-xs ${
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

            {/* Closest Approved Clinicians Quick-Pick */}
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
                    const isActiveRouteTarget = displayProfessional && String(displayProfessional.id) === String(p.id) && hasCoords && activeRoute
                    const cardDist = isActiveRouteTarget ? activeRoute.distanceKm : p._distanceKm
                    const cardEta = isActiveRouteTarget ? activeRoute.durationMin : p._etaMin
                    const isRoad = Boolean(isActiveRouteTarget && !activeRoute.isFallback)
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
                          {cardDist !== null && (
                            <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              {isRoad ? `${cardDist} km` : `~${cardDist} km`}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] font-medium text-emerald-700 mt-0.5">
                          {p.specialization || p.profession || 'Clinician'}
                        </p>
                        <p className="truncate text-[10px] text-slate-500 mt-0.5">
                          {cardEta
                            ? isRoad
                              ? `${cardEta} min drive`
                              : `~${cardEta} min est.`
                            : areaName || 'Available'}
                          {areaName && cardEta ? ` · ${areaName}` : ''}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* BOOKING DETAILS + SUMMARY + PRIMARY ACTION CARD */}
        <section className="space-y-5 rounded-3xl border border-cw-border bg-white p-5 sm:p-7 shadow-sm">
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
                {rankedProfessionals.map((p) => {
                  const isActiveTarget = displayProfessional && String(displayProfessional.id) === String(p.id) && hasCoords && activeRoute
                  const optDist = isActiveTarget ? activeRoute.distanceKm : p._distanceKm
                  const optEta = isActiveTarget ? activeRoute.durationMin : p._etaMin
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.specialization || p.profession || 'Clinician'}
                      {optDist !== null ? ` · ${optDist} km (~${optEta} min)` : ''}
                      {p.hourly_rate
                        ? ` (₦${Number(p.hourly_rate).toLocaleString()}/hr)`
                        : ''}
                    </option>
                  )
                })}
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
            className="w-full rounded-full bg-[#15803d] py-3.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#166534] hover:shadow-lg active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Submitting Request…' : 'Submit Home Visit Request →'}
          </button>
        </section>
      </form>
    </div>
  )
}