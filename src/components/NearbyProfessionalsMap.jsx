import { useCallback, useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

// Fix Vite default Leaflet marker icon paths
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  'https://api.medserd.com/api/v1'
).replace(/\/+$/, '')

// Default center (Abuja/Keffi corridor) until browser GPS resolves
const FALLBACK_CENTER = [9.0579, 7.4951]

function RecenterMap({ center }) {
  const map = useMap()
  useEffect(() => {
    if (center) map.setView(center, map.getZoom())
  }, [center, map])
  return null
}

export default function NearbyProfessionalsMap({ onSelectProfessional }) {
  const [userCoords, setUserCoords] = useState(null)
  const [radiusKm, setRadiusKm] = useState(20)
  const [professionals, setProfessionals] = useState([])
  const [loading, setLoading] = useState(true)
  const [geoError, setGeoError] = useState('')
  const [apiError, setApiError] = useState('')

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

  const handleSelect = (pro) => {
    if (!onSelectProfessional) return
    onSelectProfessional({
      ...pro,
      professional_id: pro.professional_id ?? pro.id,
    })
  }

  const center = userCoords || FALLBACK_CENTER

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
      <div className="h-72 sm:h-80 w-full relative z-0">
        <MapContainer center={center} zoom={13} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap center={userCoords} />

          {userCoords && (
            <>
              <Marker position={userCoords}>
                <Popup>
                  <strong>You are here</strong>
                </Popup>
              </Marker>
              <Circle
                center={userCoords}
                radius={radiusKm * 1000}
                pathOptions={{ color: '#059669', fillOpacity: 0.08 }}
              />
            </>
          )}

          {professionals.map((pro) => (
            <Marker key={pro.id} position={[pro.lat, pro.lng]}>
              <Popup>
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-slate-900">{pro.name}</p>
                  <p className="text-slate-600">{pro.specialty}</p>
                  <p className="font-semibold text-emerald-700">{pro.distance_km} km away</p>
                  {onSelectProfessional && (
                    <button
                      type="button"
                      onClick={() => handleSelect(pro)}
                      className="mt-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-bold"
                    >
                      Request Visit
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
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