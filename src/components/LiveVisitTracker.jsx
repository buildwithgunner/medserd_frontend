import { useEffect, useMemo, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { MessageSquare, Phone, Clock, CheckCircle2, Navigation } from 'lucide-react'
import { api } from '../services/api.js'
import StatusBadge from './common/StatusBadge.jsx'
import {
  extractLatLng,
  formatEtaFromMinutes,
  getRoadRoute,
  resolveProfessionalOrigin,
} from '../utils/location.js'
import {
  createBookingLiveChannel,
  useInterpolatedPosition,
} from '../utils/liveTracking.js'
import { formatProfessionalName } from '../utils/professions.js'
import { fetchDrivingRoute } from '../services/mapboxDirections.js'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || ''
mapboxgl.accessToken = MAPBOX_TOKEN

function createClinicianMarkerEl() {
  const el = document.createElement('div')
  el.style.cssText =
    'display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#ffffff;border:3px solid #14532d;box-shadow:0 4px 12px rgba(0,0,0,0.28);font-size:16px;cursor:pointer;'
  el.textContent = '🩺'
  return el
}

function createPatientMarkerEl() {
  const wrap = document.createElement('div')
  wrap.style.cssText =
    'position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:none;'
  wrap.innerHTML = `
    <div style="background:#15803d;color:#ffffff;padding:4px 9px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.22);margin-bottom:4px;">
      Your pin
    </div>
    <div style="width:16px;height:16px;border-radius:9999px;background:#ffffff;border:5px solid #15803d;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
  `
  return wrap
}

export default function LiveVisitTracker({
  booking: initialBooking,
  services = [],
  onOpenChat,
  onPayEscrow,
  payingBookingId = null,
  onGoToBookings,
  onResetSuccess,
}) {
  const [liveBooking, setLiveBooking] = useState(initialBooking)
  const [route, setRoute] = useState(null)
  const [etaLabel, setEtaLabel] = useState('—')
  const [mapReady, setMapReady] = useState(false)

  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const clinicianMarkerRef = useRef(null)
  const patientMarkerRef = useRef(null)
  const hasFittedOnceRef = useRef(false)

  useEffect(() => {
    setLiveBooking(initialBooking)
  }, [initialBooking])

  const bookingId = liveBooking?.id
  const status = liveBooking?.status || 'pending'

  // Adaptive live-tracking channel while pending, confirmed, or en_route
  useEffect(() => {
    if (!bookingId || !['pending', 'confirmed', 'en_route'].includes(status)) return

    const channel = createBookingLiveChannel({
      bookingId,
      status,
      fetchBooking: async (id) => {
        const res = await api.bookings.show(id)
        return res?.data || res
      },
      onUpdate: (fresh) => setLiveBooking(fresh),
    })

    return () => channel.unsubscribe()
  }, [bookingId, status])

  const patientCoords = useMemo(() => extractLatLng(liveBooking), [liveBooking])
  const clinicianOrigin = useMemo(
    () => resolveProfessionalOrigin(liveBooking?.professional),
    [liveBooking?.professional]
  )
  const animatedClinicianPos = useInterpolatedPosition(clinicianOrigin, 900)

  // Fetch road route + ETA (prefer Mapbox Directions, fallback to existing getRoadRoute)
  useEffect(() => {
    if (!patientCoords || !clinicianOrigin) return
    const controller = new AbortController()

    const loadRoute = async () => {
      try {
        if (MAPBOX_TOKEN) {
          const mb = await fetchDrivingRoute(
            { lng: clinicianOrigin.lng, lat: clinicianOrigin.lat },
            { lng: patientCoords.lng, lat: patientCoords.lat },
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

      const fallback = await getRoadRoute(
        clinicianOrigin.lat,
        clinicianOrigin.lng,
        patientCoords.lat,
        patientCoords.lng,
        { signal: controller.signal }
      )
      if (controller.signal.aborted) return
      setRoute(fallback)
      setEtaLabel(formatEtaFromMinutes(fallback?.durationMin))
    }

    loadRoute()
    return () => controller.abort()
  }, [patientCoords, clinicianOrigin])

  const boundsPoints = useMemo(() => {
    if (route?.coordinates?.length > 1) return route.coordinates
    return [
      ...(clinicianOrigin ? [[clinicianOrigin.lat, clinicianOrigin.lng]] : []),
      ...(patientCoords ? [[patientCoords.lat, patientCoords.lng]] : []),
    ]
  }, [route, clinicianOrigin, patientCoords])

  const hasAnyCoords = Boolean(patientCoords || clinicianOrigin)

  // Initialize Mapbox GL instance
  useEffect(() => {
    if (!hasAnyCoords || !MAPBOX_TOKEN || !mapContainerRef.current || mapRef.current) {
      return
    }

    const initialCenter = patientCoords
      ? [patientCoords.lng, patientCoords.lat]
      : [clinicianOrigin.lng, clinicianOrigin.lat]

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      projection: 'mercator',
      center: initialCenter,
      zoom: 14,
      pitch: 30,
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
          'line-width': 5,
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
      hasFittedOnceRef.current = false
    }
  }, [hasAnyCoords])

  // Sync patient pin marker
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !patientCoords) return

    const lngLat = [patientCoords.lng, patientCoords.lat]
    if (!patientMarkerRef.current) {
      const popup = new mapboxgl.Popup({ offset: 24 }).setText(
        liveBooking?.address || 'Your pinned location'
      )
      patientMarkerRef.current = new mapboxgl.Marker({ element: createPatientMarkerEl() })
        .setLngLat(lngLat)
        .setPopup(popup)
        .addTo(map)
    } else {
      patientMarkerRef.current.setLngLat(lngLat)
    }
  }, [mapReady, patientCoords, liveBooking?.address])

  // Sync animated clinician marker
  useEffect(() => {
    const map = mapRef.current
    const pos = animatedClinicianPos || clinicianOrigin
    if (!map || !mapReady || !pos) return

    const lat = Array.isArray(pos) ? pos[0] : pos.lat
    const lng = Array.isArray(pos) ? pos[1] : pos.lng
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

    const profName = formatProfessionalName(liveBooking?.professional)
    if (!clinicianMarkerRef.current) {
      const popup = new mapboxgl.Popup({ offset: 22 }).setText(
        `${profName} (Clinician)`
      )
      clinicianMarkerRef.current = new mapboxgl.Marker({
        element: createClinicianMarkerEl(),
      })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map)
    } else {
      clinicianMarkerRef.current.setLngLat([lng, lat])
    }
  }, [mapReady, animatedClinicianPos, clinicianOrigin, liveBooking?.professional])

  // Sync route GeoJSON + dash style
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    const source = map.getSource('route')
    if (!source) return

    const geojson =
      route?.geojson ||
      (route?.coordinates?.length > 1
        ? {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: route.coordinates.map(([lat, lng]) => [lng, lat]),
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
      route?.isFallback ? [2, 2] : [1, 0]
    )
  }, [mapReady, route])

  // Fit bounds once on initial load (or when route first arrives)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || boundsPoints.length === 0) return

    if (boundsPoints.length >= 2 && !hasFittedOnceRef.current) {
      const bounds = new mapboxgl.LngLatBounds()
      boundsPoints.forEach(([lat, lng]) => bounds.extend([lng, lat]))
      map.fitBounds(bounds, { padding: 48, maxZoom: 16, duration: 600 })
      hasFittedOnceRef.current = true
    } else if (!hasFittedOnceRef.current) {
      const [lat, lng] = boundsPoints[0]
      map.easeTo({ center: [lng, lat], zoom: 15, duration: 500 })
      hasFittedOnceRef.current = true
    }
  }, [mapReady, boundsPoints])

  const handleRecenter = () => {
    const map = mapRef.current
    if (!map) return
    if (boundsPoints.length >= 2) {
      const bounds = new mapboxgl.LngLatBounds()
      boundsPoints.forEach(([lat, lng]) => bounds.extend([lng, lat]))
      map.fitBounds(bounds, { padding: 48, maxZoom: 16, duration: 650 })
    } else if (boundsPoints.length === 1) {
      const [lat, lng] = boundsPoints[0]
      map.easeTo({ center: [lng, lat], zoom: 15, duration: 650 })
    }
  }

  if (!liveBooking) return null

  const prof = liveBooking.professional
  const profName = formatProfessionalName(prof)
  const isAccepted = status === 'confirmed'
  const isPending = status === 'pending'
  const isCloseRange =
    route?.distanceKm != null &&
    (route.distanceKm <= 0.5 || (route.durationMin != null && route.durationMin <= 3))

  const bookedService = services.find(
    (s) => String(s.id) === String(liveBooking.service_id)
  )
  const displayAmount =
    liveBooking.total_amount ||
    liveBooking.amount ||
    bookedService?.base_price ||
    prof?.hourly_rate ||
    15000
  const isPaying = payingBookingId === liveBooking.id
  const isPaid = liveBooking.payment_status === 'paid'

  return (
    <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md">
      {/* Live Map */}
      {hasAnyCoords && (
        <div className="relative h-64 sm:h-72 w-full bg-slate-100">
          {MAPBOX_TOKEN ? (
            <div ref={mapContainerRef} className="h-full w-full" />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-6 text-center text-xs font-semibold text-amber-800 bg-amber-50">
              Missing VITE_MAPBOX_TOKEN — add it to .env and Vercel, then redeploy.
            </div>
          )}

          <div className="absolute left-3.5 top-3.5 z-10 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-md">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isAccepted
                  ? 'bg-emerald-500 animate-pulse'
                  : isPending
                  ? 'bg-amber-500 animate-pulse'
                  : 'bg-slate-400'
              }`}
            />
            {isAccepted
              ? isCloseRange
                ? `${profName} is arriving nearby`
                : `${profName} is heading to you`
              : isPending
              ? `Waiting for ${profName} to accept…`
              : `Status: ${status}`}
          </div>

          {MAPBOX_TOKEN && (
            <button
              type="button"
              onClick={handleRecenter}
              className="absolute bottom-3.5 right-3.5 z-10 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-md hover:bg-slate-50 transition"
            >
              Recenter
            </button>
          )}
        </div>
      )}

      {/* Status & Actions Sheet */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={status} />
              <span className="text-xs font-semibold text-slate-400">
                #{liveBooking.id}
              </span>
            </div>
            <h2 className="mt-1.5 text-xl font-extrabold text-slate-900">
              {isAccepted
                ? isCloseRange
                  ? `${profName} is arriving at your location`
                  : `${profName} accepted your visit`
                : isPending
                ? `Request sent to ${profName}`
                : `Visit ${status}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {prof?.profession || prof?.specialization || 'Healthcare Clinician'} · ₦
              {Number(displayAmount).toLocaleString()}
            </p>
          </div>

          {route?.durationMin != null && (
            <div className="rounded-2xl bg-emerald-50 px-3.5 py-2 text-right">
              <p className="flex items-center justify-end gap-1 text-sm font-extrabold text-emerald-800">
                <Clock className="h-3.5 w-3.5" />
                {route.durationMin} min
              </p>
              <p className="text-[11px] font-semibold text-emerald-700">
                {route.distanceKm} km · ETA {etaLabel}
              </p>
            </div>
          )}
        </div>

        {isPending && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            <Navigation className="h-4 w-4 shrink-0 text-amber-700 animate-pulse" />
            <span>
              Looking for confirmation from {profName}. This updates automatically as soon as they accept.
            </span>
          </div>
        )}

        {isAccepted && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Accepted! Open the chat room to share symptoms or gate directions while {profName} heads over.
            </span>
          </div>
        )}

        {/* Primary Action Row: Chat Room + Call + Escrow */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {onOpenChat && (
            <button
              type="button"
              onClick={() => onOpenChat(liveBooking.id)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#15803d] px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#166534] transition"
            >
              <MessageSquare className="h-4 w-4" />
              Open Chat Room
            </button>
          )}

          {prof?.phone && (
            <a
              href={`tel:${prof.phone}`}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50"
            >
              <Phone className="h-4 w-4 text-emerald-700" />
              Call
            </a>
          )}

          {onPayEscrow && !isPaid && status !== 'cancelled' && (
            <button
              type="button"
              onClick={() => onPayEscrow(liveBooking.id)}
              disabled={isPaying}
              className="rounded-full border border-emerald-600 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
            >
              {isPaying
                ? 'Redirecting…'
                : `Pay ₦${Number(displayAmount).toLocaleString()}`}
            </button>
          )}
        </div>

        {(onGoToBookings || onResetSuccess) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            {onGoToBookings && (
              <button
                type="button"
                onClick={onGoToBookings}
                className="font-bold text-emerald-700 hover:underline"
              >
                View All My Visits →
              </button>
            )}
            {onResetSuccess && (
              <button
                type="button"
                onClick={onResetSuccess}
                className="font-semibold text-slate-500 hover:text-slate-800"
              >
                Book Another Visit
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}