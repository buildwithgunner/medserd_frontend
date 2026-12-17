import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import {
  Navigation,
  Clock,
  MapPin,
  X,
  Copy,
  Check,
  Phone,
  DoorOpen,
  Compass,
  CheckCircle2,
} from 'lucide-react'
import {
  extractLatLng,
  formatEtaFromMinutes,
  getRoadRoute,
  parseLocateGuide,
} from '../utils/location.js'

const clinicianIcon = L.divIcon({
  className: '',
  html: `<div style="background:#0f172a;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25)">You</div>`,
  iconSize: [42, 26],
  iconAnchor: [21, 13],
})

const patientIcon = L.divIcon({
  className: '',
  html: `<div style="background:#ea580c;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25)">Patient</div>`,
  iconSize: [58, 26],
  iconAnchor: [29, 13],
})

function FitRouteBounds({ points }) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
      if (points.length >= 2) {
        map.fitBounds(points, { padding: [36, 36], maxZoom: 16 })
      } else if (points.length === 1) {
        map.setView(points[0], 16)
      }
    }, 100)

    return () => clearTimeout(timer)
  }, [map, points])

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
    (activeRoute.distanceKm <= 0.5 || (activeRoute.durationMin != null && activeRoute.durationMin <= 3))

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

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">Visit Route &amp; Directions</h3>
            <p className="text-xs text-slate-500">
              {booking.patient_name || booking.patient?.name || 'Patient Visit'}
              {booking.id ? ` · Booking #${booking.id}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewCloseRange((v) => !v)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                showCloseRangeGuide
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
              title="Toggle close-range arrival countdown & locate guide preview"
            >
              {showCloseRangeGuide ? 'Close-Range Active' : 'Preview Close-Range'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Close directions"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Map Section */}
        <div className="relative h-60 sm:h-68 w-full bg-slate-100 shrink-0">
          {hasDest ? (
            <MapContainer center={[destLat, destLng]} zoom={15} className="h-full w-full z-0">
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FitRouteBounds points={boundsPoints} />
              {hasOrigin && (
                <Marker
                  position={[Number(liveCoords.lat), Number(liveCoords.lng)]}
                  icon={clinicianIcon}
                >
                  <Popup>Your current location</Popup>
                </Marker>
              )}
              <Marker position={[destLat, destLng]} icon={patientIcon}>
                <Popup>{fullAddress || 'Patient pinned location'}</Popup>
              </Marker>
              {activeRoute?.coordinates?.length > 1 && (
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
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-slate-500">
              <p className="font-semibold text-slate-700">No GPS coordinates saved on this booking yet.</p>
              {fullAddress && (
                <p className="mt-1 text-xs text-slate-500">
                  You can still navigate using the address below.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Summary, Close-Range Countdown, Locate Guide & Actions */}
        <div className="space-y-4 overflow-y-auto p-5">
          {/* Close-Range Arrival Countdown & Detailed Locate Guide */}
          {showCloseRangeGuide && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Compass className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                      Approaching Patient Door
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      ~{displayMeters} m away · ~{displayCountdownMin} min countdown
                    </p>
                  </div>
                </div>

                {booking.patient_phone && (
                  <a
                    href={`tel:${booking.patient_phone}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call Patient
                  </a>
                )}
              </div>

              <div className="rounded-xl bg-white border border-emerald-100 p-3 space-y-1.5 text-xs">
                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                  <DoorOpen className="h-3.5 w-3.5 text-emerald-600" />
                  Detailed Locate Guide
                </p>
                <p className="text-slate-700">
                  <span className="font-semibold">Street:</span> {locateGuide.streetAddress}
                </p>
                {locateGuide.cues.length > 0 && (
                  <p className="text-slate-700">
                    <span className="font-semibold">Landmark / Gate Cues:</span>{' '}
                    {locateGuide.cues.join(' · ')}
                  </p>
                )}
                {booking.concern_description && (
                  <p className="text-slate-500 italic">
                    Visit note: {booking.concern_description}
                  </p>
                )}
              </div>

              {onConfirmArrival && booking.status === 'confirmed' && (
                <button
                  type="button"
                  onClick={handleArrivalConfirm}
                  disabled={confirmingArrival || arrivalConfirmed}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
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

          <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-center">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Travel Time</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                {activeRoute?.durationMin != null ? `${activeRoute.durationMin} min` : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Distance</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                {activeRoute?.distanceKm != null ? `${activeRoute.distanceKm} km` : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Est. Arrival</p>
              <p className="mt-0.5 text-sm font-bold text-orange-600">{activeEta}</p>
            </div>
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 text-slate-700">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                <span>{fullAddress}</span>
              </div>
              {copyText && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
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
            {hasDest && (
              <div className="flex items-center gap-2 pl-6 text-xs text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                <span>
                  GPS: {destLat.toFixed(5)}, {destLng.toFixed(5)}
                </span>
              </div>
            )}
          </div>

          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-orange-700"
            >
              <Navigation className="h-4 w-4" />
              Start Navigation in Google Maps
            </a>
          )}
        </div>
      </div>
    </div>
  )
}