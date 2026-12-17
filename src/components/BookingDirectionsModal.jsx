import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import {
  Navigation,
  MapPin,
  X,
  Copy,
  Check,
  Phone,
  ShieldCheck,
  LocateFixed,
  MessageSquare,
  CheckCircle2,
  DoorOpen,
} from 'lucide-react'
import {
  extractLatLng,
  formatEtaFromMinutes,
  getRoadRoute,
  parseLocateGuide,
} from '../utils/location.js'

const clinicianIcon = L.divIcon({
  className: '',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#ffffff;border:3px solid #14532d;box-shadow:0 4px 12px rgba(0,0,0,0.28);font-size:16px;">🩺</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
})

const patientPinIcon = L.divIcon({
  className: '',
  html: `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:#15803d;color:#ffffff;padding:5px 10px;border-radius:10px;font-size:11px;font-weight:700;line-height:1.2;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.22);margin-bottom:6px;">
        <div>Patient here</div>
        <div style="font-size:10px;font-weight:500;opacity:0.9;">Pinned location</div>
      </div>
      <div style="width:18px;height:18px;border-radius:9999px;background:#ffffff;border:5px solid #15803d;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
})

function FitRouteBounds({ points, recenterSignal }) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
      if (points.length >= 2) {
        map.fitBounds(points, { padding: [48, 48], maxZoom: 16 })
      } else if (points.length === 1) {
        map.setView(points[0], 16)
      }
    }, 100)

    return () => clearTimeout(timer)
  }, [map, points, recenterSignal])

  return null
}

export default function BookingDirectionsModal({
  isOpen = true,
  onClose,
  booking,
  clinicianCoords,
  clinicianLocation,
  onConfirmArrival,
}) {
  const propOrigin = useMemo(
    () => extractLatLng(clinicianCoords || clinicianLocation),
    [clinicianCoords, clinicianLocation]
  )

  const [geoOrigin, setGeoOrigin] = useState(null)
  const [route, setRoute] = useState(null)
  const [etaLabel, setEtaLabel] = useState('—')
  const [copied, setCopied] = useState(false)
  const [previewCloseRange, setPreviewCloseRange] = useState(false)
  const [confirmingArrival, setConfirmingArrival] = useState(false)
  const [arrivalConfirmed, setArrivalConfirmed] = useState(false)
  const [recenterSignal, setRecenterSignal] = useState(0)

  const liveCoords = propOrigin || geoOrigin

  const destCoords = useMemo(() => extractLatLng(booking), [booking])
  const hasDest = destCoords !== null
  const destLat = destCoords?.lat ?? null
  const destLng = destCoords?.lng ?? null

  useEffect(() => {
    if (!isOpen || propOrigin) return
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          setGeoOrigin({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        () => {},
        { enableHighAccuracy: true, timeout: 8000 }
      )
    }
  }, [isOpen, propOrigin])

  useEffect(() => {
    let active = true
    if (!isOpen || !hasDest || liveCoords?.lat == null || liveCoords?.lng == null) {
      return () => {
        active = false
      }
    }

    getRoadRoute(liveCoords.lat, liveCoords.lng, destLat, destLng).then((res) => {
      if (!active) return
      setRoute(res)
      setEtaLabel(formatEtaFromMinutes(res.durationMin))
    })

    return () => {
      active = false
    }
  }, [isOpen, hasDest, liveCoords, destLat, destLng])

  const hasOrigin = liveCoords?.lat != null && liveCoords?.lng != null
  const activeRoute = hasOrigin ? route : null
  const activeEta = hasOrigin ? etaLabel : '—'

  const isNaturallyClose =
    activeRoute?.distanceKm != null &&
    (activeRoute.distanceKm <= 0.5 ||
      (activeRoute.durationMin != null && activeRoute.durationMin <= 3))

  const showCloseRangeGuide = isNaturallyClose || previewCloseRange

  const displayMeters = useMemo(() => {
    if (isNaturallyClose && activeRoute?.distanceKm != null) {
      return Math.max(20, Math.round(activeRoute.distanceKm * 1000))
    }
    if (previewCloseRange) return 240
    return null
  }, [isNaturallyClose, activeRoute, previewCloseRange])

  const displayCountdownMin = useMemo(() => {
    if (isNaturallyClose && activeRoute?.durationMin != null) {
      return Math.max(1, activeRoute.durationMin)
    }
    if (previewCloseRange) return 1
    return null
  }, [isNaturallyClose, activeRoute, previewCloseRange])

  const locateGuide = useMemo(() => parseLocateGuide(booking), [booking])

  const boundsPoints = useMemo(() => {
    if (activeRoute?.coordinates?.length > 1) return activeRoute.coordinates
    return [
      ...(hasOrigin ? [[Number(liveCoords.lat), Number(liveCoords.lng)]] : []),
      ...(hasDest ? [[destLat, destLng]] : []),
    ]
  }, [activeRoute, hasOrigin, liveCoords, hasDest, destLat, destLng])

  if (!isOpen || !booking) return null

  const fullAddress = locateGuide.streetAddress
  const copyText = hasDest
    ? `${fullAddress ? `${fullAddress} — ` : ''}${destLat.toFixed(5)}, ${destLng.toFixed(5)}`
    : fullAddress

  const mapsUrl = hasDest
    ? hasOrigin
      ? `https://www.google.com/maps/dir/?api=1&origin=${liveCoords.lat},${liveCoords.lng}&destination=${destLat},${destLng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`
    : fullAddress
    ? `https://www.google.com/maps/dir/?api=1${
        hasOrigin ? `&origin=${liveCoords.lat},${liveCoords.lng}` : ''
      }&destination=${encodeURIComponent(fullAddress)}&travelmode=driving`
    : null

  const handleCopy = async () => {
    if (!copyText) return
    try {
      await navigator.clipboard.writeText(copyText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const handleArrivalConfirm = async () => {
    if (!onConfirmArrival || confirmingArrival) return
    setConfirmingArrival(true)
    try {
      await onConfirmArrival(booking)
      setArrivalConfirmed(true)
    } finally {
      setConfirmingArrival(false)
    }
  }

  const patientName = booking.patient_name || booking.patient?.name || 'Patient'

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        {/* Map Section with Bolt-style floating controls */}
        <div className="relative h-72 sm:h-80 w-full bg-slate-100 shrink-0">
          {hasDest ? (
            <MapContainer center={[destLat, destLng]} zoom={15} className="h-full w-full z-0" zoomControl={false}>
              <TileLayer
                attribution="&copy; OpenStreetMap contributors &copy; CARTO"
                url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
              />
              <FitRouteBounds points={boundsPoints} recenterSignal={recenterSignal} />

              {hasOrigin && (
                <Marker
                  position={[Number(liveCoords.lat), Number(liveCoords.lng)]}
                  icon={clinicianIcon}
                >
                  <Popup>Your live location</Popup>
                </Marker>
              )}

              <Marker position={[destLat, destLng]} icon={patientPinIcon}>
                <Popup>{fullAddress || 'Patient pinned location'}</Popup>
              </Marker>

              {activeRoute?.coordinates?.length > 1 && (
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
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-slate-500">
              <p className="font-semibold text-slate-700">No GPS coordinates saved on this booking yet.</p>
              <p className="mt-1 text-xs text-slate-500">
                Use the address below or call the patient for exact directions.
              </p>
            </div>
          )}

          {/* Top-left floating Close/Back button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute left-3.5 top-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-800 shadow-md hover:bg-slate-50"
            aria-label="Close directions"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Top-right floating Close-Range Preview toggle */}
          <button
            type="button"
            onClick={() => setPreviewCloseRange((v) => !v)}
            className={`absolute right-3.5 top-3.5 z-10 rounded-full px-3 py-1.5 text-[11px] font-bold shadow-md transition ${
              showCloseRangeGuide
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {showCloseRangeGuide ? 'Close-Range Active' : 'Preview Close-Range'}
          </button>

          {/* Bottom-left floating pill (Safety / Unmapped Area Notice) */}
          <div className="absolute bottom-6 left-3.5 z-10 flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-md">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <span>{activeRoute?.isFallback ? 'Unmapped final stretch' : 'Visit Route'}</span>
          </div>

          {/* Bottom-right floating Recenter button */}
          {hasDest && (
            <button
              type="button"
              onClick={() => setRecenterSignal((s) => s + 1)}
              className="absolute bottom-6 right-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-800 shadow-md hover:bg-slate-50"
              aria-label="Recenter map"
              title="Recenter route"
            >
              <LocateFixed className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Bolt-Style Bottom Sheet Card */}
        <div className="relative z-20 -mt-4 flex-1 overflow-y-auto rounded-t-3xl bg-white px-5 pb-5 pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] space-y-4">
          {/* Drag Handle */}
          <div className="mx-auto h-1 w-10 rounded-full bg-slate-200" />

          {/* Header Row: Big ETA + Patient/Verified Badge */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {showCloseRangeGuide ? 'Arriving at door in' : 'Reach patient in'}
              </p>
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  {showCloseRangeGuide
                    ? `${displayCountdownMin} min`
                    : activeRoute?.durationMin != null
                    ? `${activeRoute.durationMin} min`
                    : '—'}
                </span>
                <span className="text-xs font-bold text-emerald-700">
                  {showCloseRangeGuide
                    ? `~${displayMeters} m away`
                    : activeRoute?.distanceKm != null
                    ? `${activeRoute.distanceKm} km · ETA ${activeEta}`
                    : 'GPS distance'}
                </span>
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {patientName}
                {booking.service?.name ? ` · ${booking.service.name}` : ''}
              </p>
            </div>

            {/* Verified Patient / Visit Avatar Badge */}
            <div className="relative shrink-0">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-lg font-extrabold text-emerald-800 border-2 border-white shadow-md">
                {patientName?.[0]?.toUpperCase() || 'P'}
              </div>
              <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white ring-2 ring-white">
                ✓
              </span>
            </div>
          </div>

          {/* Bolt-style Note Pill + Quick Call Patient Button */}
          <div className="flex items-center gap-2.5">
            <div className="flex flex-1 items-center gap-2.5 rounded-2xl bg-slate-100 px-3.5 py-2.5 text-xs text-slate-700">
              <MessageSquare className="h-4 w-4 shrink-0 text-slate-500" />
              <span className="truncate font-medium">
                {locateGuide.cues.length > 0
                  ? locateGuide.cues.join(' · ')
                  : booking.concern_description || fullAddress || 'Tap call if road is unmapped'}
              </span>
            </div>

            {booking.patient_phone && (
              <a
                href={`tel:${booking.patient_phone}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition"
                title={`Call ${patientName}: ${booking.patient_phone}`}
                aria-label="Call patient for directions"
              >
                <Phone className="h-5 w-5" />
              </a>
            )}
          </div>

          {/* Close-Range Countdown & Detailed Locate Guide */}
          {showCloseRangeGuide && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                  <DoorOpen className="h-4 w-4 text-emerald-700" />
                  Detailed Locate Guide · ~{displayMeters} m to door
                </p>
                {booking.patient_phone && (
                  <a
                    href={`tel:${booking.patient_phone}`}
                    className="text-xs font-bold text-emerald-800 underline"
                  >
                    Call for gate directions
                  </a>
                )}
              </div>

              <div className="rounded-xl bg-white border border-emerald-100 p-3 space-y-1 text-xs text-slate-700">
                <p>
                  <strong className="text-slate-900">Street:</strong> {fullAddress}
                </p>
                {locateGuide.cues.length > 0 && (
                  <p>
                    <strong className="text-slate-900">Landmarks / Gate:</strong>{' '}
                    {locateGuide.cues.join(' · ')}
                  </p>
                )}
                {booking.concern_description && (
                  <p className="text-slate-500 italic">
                    Note: {booking.concern_description}
                  </p>
                )}
              </div>

              {onConfirmArrival && booking.status === 'confirmed' && (
                <button
                  type="button"
                  onClick={handleArrivalConfirm}
                  disabled={confirmingArrival || arrivalConfirmed}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {arrivalConfirmed
                    ? 'Arrival Confirmed & Patient Notified ✓'
                    : confirmingArrival
                    ? 'Confirming Arrival…'
                    : 'Confirm Arrival at Door'}
                </button>
              )}
            </div>
          )}

          {/* Address & Copy Strip */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="flex items-start gap-2 text-slate-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold text-slate-800">{fullAddress}</p>
                {hasDest && (
                  <p className="text-[11px] text-slate-400 font-mono">
                    {destLat.toFixed(5)}, {destLng.toFixed(5)}
                  </p>
                )}
              </div>
            </div>
            {copyText && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </>
                )}
              </button>
            )}
          </div>

          {/* Primary Navigation CTA + Call Fallback */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#15803d] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#166534] transition"
              >
                <Navigation className="h-4 w-4" />
                Navigate to Patient (or Nearest Road)
              </a>
            )}
            {booking.patient_phone && (
              <a
                href={`tel:${booking.patient_phone}`}
                className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 transition"
              >
                <Phone className="h-4 w-4 text-emerald-700" />
                Call Patient
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}