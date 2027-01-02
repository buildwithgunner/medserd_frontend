import { useCallback, useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || ''
mapboxgl.accessToken = MAPBOX_TOKEN

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  'https://api.medserd.com/api/v1'
).replace(/\/+$/, '')

// Default center (Abuja/Keffi corridor) until browser GPS resolves: [lng, lat]
const FALLBACK_CENTER = [7.4951, 9.0579]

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

function createUserMarkerEl() {
  const el = document.createElement('div')
  el.style.cssText =
    'width:16px;height:16px;border-radius:9999px;background:#0f172a;border:3px solid #ffffff;box-shadow:0 0 0 5px rgba(5,150,105,0.28);'
  return el
}

function createClinicianMarkerEl() {
  const el = document.createElement('div')
  el.style.cssText =
    'display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#059669;color:#ffffff;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.3);font-size:13px;cursor:pointer;'
  el.textContent = '🩺'
  return el
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export default function NearbyProfessionalsMap({ onSelectProfessional }) {
  const [userCoords, setUserCoords] = useState(null)
  const [radiusKm, setRadiusKm] = useState(20)
  const [professionals, setProfessionals] = useState([])
  const [loading, setLoading] = useState(true)
  const [geoError, setGeoError] = useState('')
  const [apiError, setApiError] = useState('')
  const [mapReady, setMapReady] = useState(false)

  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const userMarkerRef = useRef(null)
  const proMarkersRef = useRef([])
  const selectHandlerRef = useRef(onSelectProfessional)

  useEffect(() => {
    selectHandlerRef.current = onSelectProfessional
  }, [onSelectProfessional])

  const requestUserLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGeoError('Browser geolocation is unavailable.')
      setLoading(false)
      return
    }

    setLoading(true)
    setGeoError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoError('')
        setUserCoords([pos.coords.latitude, pos.coords.longitude])
      },
      (err) => {
        setGeoError(err.message || 'Enable location access to see professionals near you.')
        setLoading(false)
      },
      { enableHighAccuracy: true, timeout: 12000 }
    )
  }, [])

  useEffect(() => {
    requestUserLocation()
  }, [requestUserLocation])

  const fetchNearby = useCallback(async () => {
    if (!userCoords) return
    const token =
      localStorage.getItem('token') || localStorage.getItem('cw_token')

    try {
      const [lat, lng] = userCoords
      const headers = { Accept: 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`

      const res = await fetch(
        `${API_BASE}/professionals/nearby?lat=${lat}&lng=${lng}&radius=${radiusKm}`,
        { headers }
      )
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setApiError(data.message || 'Unable to load nearby professionals right now.')
        return
      }

      setApiError('')
      setProfessionals(data.professionals || data.data || [])
    } catch {
      // Keep last known list on transient network blip
    } finally {
      setLoading(false)
    }
  }, [userCoords, radiusKm])

  useEffect(() => {
    if (!userCoords) return
    fetchNearby()
    const interval = setInterval(fetchNearby, 15000)
    return () => clearInterval(interval)
  }, [userCoords, fetchNearby])

  const handleSelect = useCallback((pro) => {
    if (!selectHandlerRef.current) return
    selectHandlerRef.current({
      ...pro,
      professional_id: pro.professional_id ?? pro.id,
    })
  }, [])

  // Init Mapbox map once
  useEffect(() => {
    if (!MAPBOX_TOKEN || !mapContainerRef.current || mapRef.current) return

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      projection: 'mercator',
      center: FALLBACK_CENTER,
      zoom: 13,
    })

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right')

    map.on('load', () => {
      map.addSource('search-radius', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })

      map.addLayer({
        id: 'search-radius-fill',
        type: 'fill',
        source: 'search-radius',
        paint: {
          'fill-color': '#059669',
          'fill-opacity': 0.08,
        },
      })

      map.addLayer({
        id: 'search-radius-line',
        type: 'line',
        source: 'search-radius',
        paint: {
          'line-color': '#059669',
          'line-width': 1.5,
        },
      })

      setMapReady(true)
    })

    mapRef.current = map
    return () => {
      userMarkerRef.current?.remove()
      userMarkerRef.current = null
      proMarkersRef.current.forEach((m) => m.remove())
      proMarkersRef.current = []
      map.remove()
      mapRef.current = null
      setMapReady(false)
    }
  }, [])

  // Sync user marker + radius circle + recenter
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !userCoords) return

    const [lat, lng] = userCoords
    const lngLat = [lng, lat]

    if (!userMarkerRef.current) {
      const popup = new mapboxgl.Popup({ offset: 14 }).setHTML(
        '<strong style="font-size:12px;">You are here</strong>'
      )
      userMarkerRef.current = new mapboxgl.Marker({ element: createUserMarkerEl() })
        .setLngLat(lngLat)
        .setPopup(popup)
        .addTo(map)
    } else {
      userMarkerRef.current.setLngLat(lngLat)
    }

    const source = map.getSource('search-radius')
    if (source) {
      source.setData({
        type: 'FeatureCollection',
        features: [createCirclePolygon(userCoords, radiusKm * 1000)],
      })
    }

    map.easeTo({ center: lngLat, duration: 500 })
  }, [mapReady, userCoords, radiusKm])

  // Sync clinician markers
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return

    proMarkersRef.current.forEach((m) => m.remove())
    proMarkersRef.current = []

    professionals.forEach((pro) => {
      const lat = Number(pro?.lat ?? pro?.latitude)
      const lng = Number(pro?.lng ?? pro?.longitude)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

      const container = document.createElement('div')
      container.style.cssText = 'font-size:12px;line-height:1.4;'
      container.innerHTML = `
        <p style="font-weight:700;color:#0f172a;margin:0;">${escapeHtml(pro.name)}</p>
        <p style="color:#475569;margin:2px 0 0;">${escapeHtml(pro.specialty || '')}</p>
        <p style="color:#047857;font-weight:600;margin:2px 0 6px;">${escapeHtml(
          pro.distance_km ?? ''
        )} km away</p>
      `

      if (selectHandlerRef.current) {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.textContent = 'Request Visit'
        btn.style.cssText =
          'padding:4px 10px;border-radius:4px;background:#059669;color:#ffffff;font-weight:700;font-size:11px;border:0;cursor:pointer;'
        btn.addEventListener('click', () => handleSelect(pro))
        container.appendChild(btn)
      }

      const popup = new mapboxgl.Popup({ offset: 16 }).setDOMContent(container)
      const marker = new mapboxgl.Marker({ element: createClinicianMarkerEl() })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map)

      proMarkersRef.current.push(marker)
    })
  }, [mapReady, professionals, handleSelect])

  return (
    <div className="bg-white rounded-2xl border border-cw-border shadow-sm overflow-hidden">
      {/* Header Controls */}
      <div className="p-4 sm:p-5 border-b border-cw-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-cw-heading">
            Nearby Available Professionals
          </h2>
          <p className="text-xs text-cw-muted">
            Live clinical responders active within {radiusKm} km of your location
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border border-cw-border text-xs font-bold text-cw-heading bg-white"
          >
            <option value={5}>Within 5 km</option>
            <option value={10}>Within 10 km</option>
            <option value={20}>Within 20 km</option>
            <option value={50}>Within 50 km</option>
          </select>

          <button
            type="button"
            onClick={requestUserLocation}
            className="px-3 py-1.5 rounded-xl bg-cw-primary/10 text-cw-primary text-xs font-bold hover:bg-cw-primary/20 transition"
          >
            Refresh GPS
          </button>
        </div>
      </div>

      {geoError && (
        <div className="p-3 bg-amber-50 border-b border-amber-200 text-xs font-semibold text-amber-800 flex items-center justify-between gap-2">
          <span>⚠️ {geoError}</span>
          <button
            type="button"
            onClick={requestUserLocation}
            className="underline font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {apiError && !geoError && (
        <div className="p-3 bg-rose-50 border-b border-rose-200 text-xs font-semibold text-rose-800 flex items-center justify-between gap-2">
          <span>⚠️ {apiError}</span>
          <button
            type="button"
            onClick={fetchNearby}
            className="underline font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Map */}
      <div className="h-72 sm:h-80 w-full relative z-0 bg-slate-100">
        {MAPBOX_TOKEN ? (
          <div ref={mapContainerRef} className="h-full w-full" />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6 text-center text-xs font-semibold text-amber-800 bg-amber-50">
            Missing VITE_MAPBOX_TOKEN — add it to .env and Vercel, then redeploy.
          </div>
        )}
      </div>

      {/* Nearby List */}
      <div className="p-4 divide-y divide-cw-border">
        {loading ? (
          <p className="text-xs text-cw-muted py-3 text-center">Locating nearby clinicians…</p>
        ) : professionals.length === 0 ? (
          <p className="text-xs text-cw-muted py-3 text-center">
            No professionals online within {radiusKm} km right now. Try expanding the radius.
          </p>
        ) : (
          professionals.map((pro) => (
            <div key={pro.id} className="py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-cw-heading">{pro.name}</p>
                <p className="text-xs text-cw-muted">
                  {pro.specialty} · <span className="font-semibold text-cw-primary">{pro.distance_km} km away</span>
                </p>
              </div>
              {onSelectProfessional && (
                <button
                  type="button"
                  onClick={() => handleSelect(pro)}
                  className="px-3.5 py-2 rounded-full bg-cw-primary text-white text-xs font-bold hover:bg-cw-primary-hover transition"
                >
                  Book Visit
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}