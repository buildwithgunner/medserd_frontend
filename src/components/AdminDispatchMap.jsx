import { useEffect, useMemo, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { resolveProfessionalOrigin } from '../utils/location.js'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || ''
mapboxgl.accessToken = MAPBOX_TOKEN

const DEFAULT_CENTER = [7.4951, 9.0579] // [lng, lat] Abuja fallback

function parseCoords(item) {
  const rawLat = item?.latitude ?? item?.lat ?? item?.user?.latitude
  const rawLng = item?.longitude ?? item?.lng ?? item?.user?.longitude
  const lat = Number(rawLat)
  const lng = Number(rawLng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat === 0 && lng === 0) return null
  return [lat, lng]
}

function isAccredited(pro) {
  const approved =
    pro?.is_approved === true || pro?.is_approved === 1 || pro?.is_approved === '1'
  if (!approved) return false
  if (pro?.verification_status) {
    return !['rejected', 'pending_review', 'suspended'].includes(pro.verification_status)
  }
  return true
}

function createDotMarkerEl(color) {
  const el = document.createElement('div')
  el.style.cssText = `width:14px;height:14px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 1px 5px rgba(0,0,0,0.4);cursor:pointer;`
  return el
}

function createCirclePolygon([lat, lng], radiusMeters, steps = 48) {
  const coords = []
  const earthRadius = 6378137
  const latRad = (lat * Math.PI) / 180
  const lngRad = (lng * Math.PI) / 180

  for (let i = 0; i <= steps; i++) {
    const bearing = (i * 2 * Math.PI) / steps
    const distRatio = radiusMeters / earthRadius

    const destLat = Math.asin(
      Math.sin(latRad) * Math.cos(distRatio) +
        Math.cos(latRad) * Math.sin(distRatio) * Math.cos(bearing)
    )
    const destLng =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(distRatio) * Math.cos(latRad),
        Math.cos(distRatio) - Math.sin(latRad) * Math.sin(destLat)
      )

    coords.push([(destLng * 180) / Math.PI, (destLat * 180) / Math.PI])
  }

  return {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
  }
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export default function AdminDispatchMap({
  professionals = [],
  bookings = [],
  serviceAreas = [],
}) {
  const [showClinicians, setShowClinicians] = useState(true)
  const [showBookings, setShowBookings] = useState(true)
  const [showZones, setShowZones] = useState(true)
  const [mapReady, setMapReady] = useState(false)

  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef([])
  const lastBoundsKeyRef = useRef('')

  const totalAccredited = useMemo(
    () => professionals.filter(isAccredited),
    [professionals]
  )

  const accreditedClinicians = useMemo(() => {
    return totalAccredited
      .map((pro) => {
        const direct = parseCoords(pro)
        if (direct) return { ...pro, coords: direct }
        const origin = resolveProfessionalOrigin(pro)
        return origin ? { ...pro, coords: [origin.lat, origin.lng] } : null
      })
      .filter(Boolean)
  }, [totalAccredited])

  const mappedBookings = useMemo(() => {
    return bookings
      .map((b) => ({ ...b, coords: parseCoords(b) }))
      .filter((b) => Boolean(b.coords))
  }, [bookings])

  const mappedZones = useMemo(() => {
    return serviceAreas
      .map((area) => ({
        ...area,
        coords: parseCoords(area),
        radiusMeters: Number(area?.radius_km || area?.radius || 8) * 1000,
      }))
      .filter((area) => Boolean(area.coords))
  }, [serviceAreas])

  const allPoints = useMemo(() => {
    const pts = []
    if (showClinicians) accreditedClinicians.forEach((p) => pts.push(p.coords))
    if (showBookings) mappedBookings.forEach((b) => pts.push(b.coords))
    if (showZones) mappedZones.forEach((z) => pts.push(z.coords))
    return pts
  }, [showClinicians, showBookings, showZones, accreditedClinicians, mappedBookings, mappedZones])

  // Init Mapbox map
  useEffect(() => {
    if (!MAPBOX_TOKEN || !containerRef.current || mapRef.current) return

    const initialCenter = allPoints[0]
      ? [allPoints[0][1], allPoints[0][0]]
      : DEFAULT_CENTER

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      projection: 'mercator',
      center: initialCenter,
      zoom: 12,
    })

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right')

    map.on('load', () => {
      map.addSource('dispatch-zones', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })

      map.addLayer({
        id: 'dispatch-zones-fill',
        type: 'fill',
        source: 'dispatch-zones',
        paint: {
          'fill-color': '#0ea5e9',
          'fill-opacity': 0.1,
        },
      })

      map.addLayer({
        id: 'dispatch-zones-line',
        type: 'line',
        source: 'dispatch-zones',
        paint: {
          'line-color': '#0284c7',
          'line-width': 1.5,
        },
      })

      setMapReady(true)
    })

    mapRef.current = map
    return () => {
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []
      map.remove()
      mapRef.current = null
      setMapReady(false)
      lastBoundsKeyRef.current = ''
    }
  }, [])

  // Sync zones GeoJSON + zone center markers
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return

    const source = map.getSource('dispatch-zones')
    if (source) {
      const features = showZones
        ? mappedZones.map((zone) => ({
            ...createCirclePolygon(zone.coords, zone.radiusMeters),
            properties: {
              name: zone.name || 'Service Zone',
              region: zone.region || '',
              radiusKm: (zone.radiusMeters / 1000).toFixed(1),
            },
          }))
        : []

      source.setData({ type: 'FeatureCollection', features })
    }

    // Rebuild markers cleanly on data/toggle changes
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []

    if (showZones) {
      mappedZones.forEach((zone) => {
        const [lat, lng] = zone.coords
        const popup = new mapboxgl.Popup({ offset: 12 }).setHTML(`
          <div style="font-size:12px;line-height:1.4;">
            <p style="font-weight:700;color:#0f172a;margin:0;">${escapeHtml(zone.name)}</p>
            ${
              zone.region
                ? `<p style="color:#475569;margin:2px 0 0;">Region: ${escapeHtml(zone.region)}</p>`
                : ''
            }
            <p style="color:#0369a1;font-weight:600;margin:2px 0 0;">Radius: ${(
              zone.radiusMeters / 1000
            ).toFixed(1)} km</p>
          </div>
        `)
        const marker = new mapboxgl.Marker({ element: createDotMarkerEl('#0284c7') })
          .setLngLat([lng, lat])
          .setPopup(popup)
          .addTo(map)
        markersRef.current.push(marker)
      })
    }

    if (showClinicians) {
      accreditedClinicians.forEach((pro) => {
        const [lat, lng] = pro.coords
        const popup = new mapboxgl.Popup({ offset: 12 }).setHTML(`
          <div style="font-size:12px;line-height:1.4;">
            <p style="font-weight:700;color:#0f172a;margin:0;">${escapeHtml(pro.name)}</p>
            <p style="color:#475569;margin:2px 0 0;">${escapeHtml(
              pro.specialization || pro.profession || ''
            )}</p>
            <p style="color:#047857;font-weight:600;margin:2px 0 0;">Accredited · ${
              pro.is_available ? 'Available' : 'Offline'
            }</p>
          </div>
        `)
        const marker = new mapboxgl.Marker({ element: createDotMarkerEl('#059669') })
          .setLngLat([lng, lat])
          .setPopup(popup)
          .addTo(map)
        markersRef.current.push(marker)
      })
    }

    if (showBookings) {
      mappedBookings.forEach((booking) => {
        const [lat, lng] = booking.coords
        const popup = new mapboxgl.Popup({ offset: 12 }).setHTML(`
          <div style="font-size:12px;line-height:1.4;">
            <p style="font-weight:700;color:#0f172a;margin:0;">Visit #${escapeHtml(
              booking.id
            )} · ${escapeHtml(booking.status || 'pending')}</p>
            ${
              booking.address
                ? `<p style="color:#475569;margin:2px 0 0;">${escapeHtml(booking.address)}</p>`
                : ''
            }
            ${
              booking.service?.name
                ? `<p style="color:#c2410c;font-weight:600;margin:2px 0 0;">${escapeHtml(
                    booking.service.name
                  )}</p>`
                : ''
            }
          </div>
        `)
        const marker = new mapboxgl.Marker({ element: createDotMarkerEl('#ea580c') })
          .setLngLat([lng, lat])
          .setPopup(popup)
          .addTo(map)
        markersRef.current.push(marker)
      })
    }
  }, [
    mapReady,
    showZones,
    showClinicians,
    showBookings,
    mappedZones,
    accreditedClinicians,
    mappedBookings,
  ])

  // Fit bounds whenever visible points change
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || allPoints.length === 0) return

    const key = allPoints.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join('|')
    if (key === lastBoundsKeyRef.current) return
    lastBoundsKeyRef.current = key

    if (allPoints.length === 1) {
      map.easeTo({ center: [allPoints[0][1], allPoints[0][0]], zoom: 13, duration: 500 })
    } else {
      const bounds = new mapboxgl.LngLatBounds()
      allPoints.forEach(([lat, lng]) => bounds.extend([lng, lat]))
      map.fitBounds(bounds, { padding: 40, maxZoom: 14, duration: 600 })
    }
  }, [mapReady, allPoints])

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Dispatch &amp; Open Coverage Map
          </h2>
          <p className="text-xs text-slate-500">
            Open coverage active everywhere — patients can book from any location (optional zones shown below)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setShowClinicians((v) => !v)}
            className={`rounded-full border px-3 py-1.5 transition ${
              showClinicians
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-400'
            }`}
          >
            ● Clinicians ({totalAccredited.length}
            {accreditedClinicians.length !== totalAccredited.length
              ? ` · ${accreditedClinicians.length} pinned`
              : ''}
            )
          </button>

          <button
            type="button"
            onClick={() => setShowBookings((v) => !v)}
            className={`rounded-full border px-3 py-1.5 transition ${
              showBookings
                ? 'border-orange-600 bg-orange-50 text-orange-800'
                : 'border-slate-200 bg-white text-slate-400'
            }`}
          >
            ● Bookings ({bookings.length}
            {mappedBookings.length !== bookings.length
              ? ` · ${mappedBookings.length} pinned`
              : ''}
            )
          </button>

          <button
            type="button"
            onClick={() => setShowZones((v) => !v)}
            className={`rounded-full border px-3 py-1.5 transition ${
              showZones
                ? 'border-sky-600 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-400'
            }`}
          >
            ◯ Zones ({mappedZones.length}/{serviceAreas.length} pinned)
          </button>
        </div>
      </div>

      <div className="h-[420px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        {MAPBOX_TOKEN ? (
          <div ref={containerRef} className="h-full w-full" />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6 text-center text-xs font-semibold text-amber-800 bg-amber-50">
            Missing VITE_MAPBOX_TOKEN — add it to .env and Vercel, then redeploy.
          </div>
        )}
      </div>

      {serviceAreas.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {serviceAreas.map((area) => (
            <span
              key={area.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
            >
              <span>{area.name}</span>
              {area.postal_code && (
                <span className="text-slate-400">({area.postal_code})</span>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}