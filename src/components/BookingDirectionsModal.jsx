import { useEffect, useMemo, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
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
  getRoadRoute,
  parseLocateGuide,
} from '../utils/location.js'
import { useInterpolatedPosition } from '../utils/liveTracking.js'
import { fetchDrivingRoute } from '../services/mapboxDirections.js'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || ''
mapboxgl.accessToken = MAPBOX_TOKEN

function createClinicianMarkerEl() {
  const el = document.createElement('div')
  el.style.cssText =
    'display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#ffffff;border:3px solid #14532d;box-shadow:0 3px 10px rgba(0,0,0,0.25);font-size:14px;cursor:pointer;'
  el.textContent = '🩺'
  return el
}

function createPatientMarkerEl() {
  const wrap = document.createElement('div')
  wrap.style.cssText =
    'position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:none;'
  wrap.innerHTML = `
    <div style="background:#15803d;color:#ffffff;padding:4px 9px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.22);margin-bottom:4px;">
      Patient
    </div>
    <div style="width:16px;height:16px;border-radius:9999px;background:#ffffff;border:5px solid #15803d;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
  `
  return wrap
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
  const [mapReady, setMapReady] = useState(false)

  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const clinicianMarkerRef = useRef(null)
  const patientMarkerRef = useRef(null)
  const hasFittedRef = useRef(false)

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

  const hasOrigin = liveCoords?.lat != null && liveCoords?.lng != null

  useEffect(() => {
    if (!isOpen || !hasDest || !hasOrigin) return
    const controller = new AbortController()

    const loadRoute = async () => {
      try {
        if (MAPBOX_TOKEN) {
          const mb = await fetchDrivingRoute(
            { lng: Number(liveCoords.lng), lat: Number(liveCoords.lat) },
            { lng: destLng, lat: destLat },
            controller.signal
          )
          if (controller.signal.aborted) return
          if (mb?.routeGeoJson?.geometry?.coordinates?.length > 1) {
            const durationMin = Math.max(1, Math.round(mb.durationSeconds / 60))
            const distanceKm = Number((mb.distanceMeters / 1000).toFixed(1))
            const latLngCoords = mb.routeGeoJson.geometry.coordinates.map(([lng, lat]) => [
              lat,
              lng,
            ])
            setRoute({
              coordinates: latLngCoords,
              geojson: mb.routeGeoJson,
              durationMin,
              distanceKm,
              isFallback: false,
            })
            setEtaLabel(mb.etaText || formatEtaFromMinutes(durationMin))
            return
          }
        }
      } catch (err) {
        if (err.name === 'AbortError') return
      }

      const fallback = await getRoadRoute(liveCoords.lat, liveCoords.lng, destLat, destLng, {
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      setRoute(fallback)
      setEtaLabel(formatEtaFromMinutes(fallback?.durationMin))
    }

    loadRoute()
    return () => controller.abort()
  }, [isOpen, hasDest, hasOrigin, liveCoords, destLat, destLng])

  const activeRoute = hasOrigin ? route : null
  const activeEta = hasOrigin ? etaLabel : '—'

  const isCloseRange =
    activeRoute?.distanceKm != null &&
    (activeRoute.distanceKm <= 0.5 ||
      (activeRoute.durationMin != null && activeRoute.durationMin <= 3))

  const locateGuide = useMemo(() => parseLocateGuide(booking), [booking])
  const fullAddress = locateGuide.streetAddress

  const boundsPoints = useMemo(() => {
    if (activeRoute?.coordinates?.length > 1) return activeRoute.coordinates
    return [
      ...(hasOrigin ? [[Number(liveCoords.lat), Number(liveCoords.lng)]] : []),
      ...(hasDest ? [[destLat, destLng]] : []),
    ]
  }, [activeRoute, hasOrigin, liveCoords, hasDest, destLat, destLng])

  // Init Mapbox GL instance when modal opens with a destination
  useEffect(() => {
    if (!isOpen || !hasDest || !MAPBOX_TOKEN || !mapContainerRef.current || mapRef.current) {
      return
    }

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      projection: 'mercator',
      center: [destLng, destLat],
      zoom: 14,
      pitch: 25,
    })

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right')

    map.on('load', () => {
      map.addSource('route', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [] },
        },
      })

      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#14532d',
          'line-width': 4.5,
          'line-opacity': 0.9,
        },
      })

      setMapReady(true)
    })

    mapRef.current = map
    return () => {
      clinicianMarkerRef.current?.remove()
      patientMarkerRef.current?.remove()
      clinicianMarkerRef.current = null
      patientMarkerRef.current = null
      map.remove()
      mapRef.current = null
      setMapReady(false)
      hasFittedRef.current = false
    }
  }, [isOpen, hasDest, destLat, destLng])

  // Patient destination marker
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !hasDest) return

    const lngLat = [destLng, destLat]
    if (!patientMarkerRef.current) {
      const popup = new mapboxgl.Popup({ offset: 24 }).setText(
        fullAddress || 'Patient location'
      )
      patientMarkerRef.current = new mapboxgl.Marker({ element: createPatientMarkerEl() })
        .setLngLat(lngLat)
        .setPopup(popup)
        .addTo(map)
    } else {
      patientMarkerRef.current.setLngLat(lngLat)
    }
  }, [mapReady, hasDest, destLat, destLng, fullAddress])

  // Animated clinician marker
  useEffect(() => {
    const map = mapRef.current
    const pos = animatedClinicianPos || liveCoords
    if (!map || !mapReady || !pos) return

    const lat = Array.isArray(pos) ? pos[0] : pos.lat
    const lng = Array.isArray(pos) ? pos[1] : pos.lng
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

    if (!clinicianMarkerRef.current) {
      const popup = new mapboxgl.Popup({ offset: 22 }).setText('You')
      clinicianMarkerRef.current = new mapboxgl.Marker({
        element: createClinicianMarkerEl(),
      })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map)
    } else {
      clinicianMarkerRef.current.setLngLat([lng, lat])
    }
  }, [mapReady, animatedClinicianPos, liveCoords])

  // Route polyline
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    const source = map.getSource('route')
    if (!source) return

    const geojson =
      activeRoute?.geojson ||
      (activeRoute?.coordinates?.length > 1
        ? {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: activeRoute.coordinates.map(([lat, lng]) => [lng, lat]),
            },
          }
        : {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: [] },
          })

    source.setData(geojson)
    map.setPaintProperty(
      'route-line',
      'line-dasharray',
      activeRoute?.isFallback ? [2, 2] : [1, 0]
    )
  }, [mapReady, activeRoute])

  // Fit bounds on open/route arrival and on recenter button
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || boundsPoints.length === 0) return

    const shouldFit = !hasFittedRef.current || recenterSignal > 0
    if (!shouldFit) return

    if (boundsPoints.length >= 2) {
      const bounds = new mapboxgl.LngLatBounds()
      boundsPoints.forEach(([lat, lng]) => bounds.extend([lng, lat]))
      map.fitBounds(bounds, { padding: 48, maxZoom: 16, duration: 600 })
    } else {
      const [lat, lng] = boundsPoints[0]
      map.easeTo({ center: [lng, lat], zoom: 15, duration: 500 })
    }
    hasFittedRef.current = true
  }, [mapReady, boundsPoints, recenterSignal])

  if (!isOpen || !booking) return null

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
            MAPBOX_TOKEN ? (
              <div ref={mapContainerRef} className="h-full w-full" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs font-semibold text-amber-800 bg-amber-50">
                Missing VITE_MAPBOX_TOKEN — add it to .env and Vercel, then redeploy.
              </div>
            )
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

          {hasDest && MAPBOX_TOKEN && (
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