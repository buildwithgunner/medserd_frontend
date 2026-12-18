import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import {
  Navigation,
  MapPin,
  X,
  Phone,
  LocateFixed,
  CheckCircle2,
  DoorOpen,
} from 'lucide-react'
import {
  extractLatLng,
  formatEtaFromMinutes,
  getMapTileConfig,
  getRoadRoute,
  parseLocateGuide,
} from '../utils/location.js'
import { useInterpolatedPosition } from '../utils/liveTracking.js'

const clinicianIcon = L.divIcon({
  className: '',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#ffffff;border:3px solid #14532d;box-shadow:0 3px 10px rgba(0,0,0,0.25);font-size:14px;">🩺</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
})

const patientPinIcon = L.divIcon({
  className: '',
  html: `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:#15803d;color:#ffffff;padding:4px 9px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.22);margin-bottom:4px;">
        Patient
      </div>
      <div style="width:16px;height:16px;border-radius:9999px;background:#ffffff;border:5px solid #15803d;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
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
        map.fitBounds(points, { padding: [44, 44], maxZoom: 16 })
      } else if (points.length === 1) {
        map.setView(points[0], 15)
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
  const [confirmingArrival, setConfirmingArrival] = useState(false)
  const [arrivalConfirmed, setArrivalConfirmed] = useState(false)
  const [recenterSignal, setRecenterSignal] = useState(0)

  const liveCoords = propOrigin || geoOrigin
  const animatedClinicianPos = useInterpolatedPosition(liveCoords, 900)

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
    if (!isOpen || !hasDest || liveCoords?.lat == null || liveCoords?.lng == null) {
      return
    }

    const controller = new AbortController()
    getRoadRoute(liveCoords.lat, liveCoords.lng, destLat, destLng, {
      signal: controller.signal,
    }).then((res) => {
      if (controller.signal.aborted) return
      setRoute(res)
      setEtaLabel(formatEtaFromMinutes(res.durationMin))
    })

    return () => {
      controller.abort()
    }
  }, [isOpen, hasDest, liveCoords, destLat, destLng])

  const hasOrigin = liveCoords?.lat != null && liveCoords?.lng != null
  const activeRoute = hasOrigin ? route : null
  const activeEta = hasOrigin ? etaLabel : '—'

  const isCloseRange =
    activeRoute?.distanceKm != null &&
    (activeRoute.distanceKm <= 0.5 ||
      (activeRoute.durationMin != null && activeRoute.durationMin <= 3))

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
  const mapsUrl = hasDest
    ? hasOrigin
      ? `https://www.google.com/maps/dir/?api=1&origin=${liveCoords.lat},${liveCoords.lng}&destination=${destLat},${destLng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`
    : fullAddress
    ? `https://www.google.com/maps/dir/?api=1${
        hasOrigin ? `&origin=${liveCoords.lat},${liveCoords.lng}` : ''
      }&destination=${encodeURIComponent(fullAddress)}&travelmode=driving`
    : null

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
        {/* Clean Map */}
        <div className="relative h-72 sm:h-80 w-full bg-slate-100 shrink-0">
          {hasDest ? (
            <MapContainer
              center={[destLat, destLng]}
              zoom={15}
              className="h-full w-full z-0"
              zoomControl={false}
            >
              <TileLayer {...getMapTileConfig()} />
              <FitRouteBounds points={boundsPoints} recenterSignal={recenterSignal} />

              {animatedClinicianPos && (
                <Marker
                  position={animatedClinicianPos}
                  icon={clinicianIcon}
                >
                  <Popup>You</Popup>
                </Marker>
              )}

              <Marker position={[destLat, destLng]} icon={patientPinIcon}>
                <Popup>{fullAddress || 'Patient location'}</Popup>
              </Marker>

              {activeRoute?.coordinates?.length > 1 && (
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
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-slate-500">
              <p className="font-semibold text-slate-700">No GPS pin on this booking</p>
              <p className="mt-1 text-xs text-slate-500">
                Use the address or call the patient below.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="absolute left-3.5 top-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-800 shadow-md hover:bg-slate-50"
            aria-label="Close directions"
          >
            <X className="h-5 w-5" />
          </button>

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

        {/* Clean Bottom Sheet */}
        <div className="relative z-20 -mt-4 flex-1 overflow-y-auto rounded-t-3xl bg-white px-5 pb-5 pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] space-y-4">
          <div className="mx-auto h-1 w-10 rounded-full bg-slate-200" />

          {/* ETA + Patient Row */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  {activeRoute?.durationMin != null ? `${activeRoute.durationMin} min` : '—'}
                </span>
                {activeRoute?.distanceKm != null && (
                  <span className="text-xs font-bold text-emerald-700">
                    {activeRoute.distanceKm} km · ETA {activeEta}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                {patientName}
                {booking.service?.name ? ` · ${booking.service.name}` : ''}
              </p>
            </div>

            {booking.patient_phone && (
              <a
                href={`tel:${booking.patient_phone}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition"
                title={`Call ${patientName}`}
                aria-label="Call patient"
              >
                <Phone className="h-5 w-5" />
              </a>
            )}
          </div>

          {/* Address + Landmark */}
          <div className="flex items-start gap-2.5 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div className="space-y-0.5">
              <p className="font-semibold text-slate-900">{fullAddress || 'Address pending'}</p>
              {locateGuide.cues.length > 0 && (
                <p className="text-slate-600">{locateGuide.cues.join(' · ')}</p>
              )}
            </div>
          </div>

          {/* Close-Range Locate & Confirm Arrival Card */}
          {(isCloseRange || (onConfirmArrival && booking.status === 'confirmed')) && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-800">
                <span className="flex items-center gap-1.5">
                  <DoorOpen className="h-4 w-4 text-emerald-700" />
                  Locate &amp; Confirm Arrival
                  {isCloseRange && activeRoute?.distanceKm != null
                    ? ` · ~${Math.max(20, Math.round(activeRoute.distanceKm * 1000))} m`
                    : ''}
                </span>
                {booking.patient_phone && (
                  <a href={`tel:${booking.patient_phone}`} className="underline">
                    Call patient
                  </a>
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

          {/* Primary Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#15803d] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#166534] transition"
              >
                <Navigation className="h-4 w-4" />
                Navigate
              </a>
            )}
            {booking.patient_phone && (
              <a
                href={`tel:${booking.patient_phone}`}
                className="flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 transition"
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