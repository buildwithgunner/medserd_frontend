import { useEffect, useMemo, useState } from 'react'
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { getMapTileConfig, resolveProfessionalOrigin } from '../utils/location.js'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

const DEFAULT_CENTER = [9.0579, 7.4951]

const clinicianIcon = new L.DivIcon({
  className: 'custom-map-pin',
  html: '<div style="width:14px;height:14px;border-radius:9999px;background:#059669;border:2.5px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
})

const bookingIcon = new L.DivIcon({
  className: 'custom-map-pin',
  html: '<div style="width:14px;height:14px;border-radius:9999px;background:#ea580c;border:2.5px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
})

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

function FitBounds({ points }) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 100)

    if (points.length === 1) {
      map.setView(points[0], 13)
    } else if (points.length > 1) {
      const bounds = L.latLngBounds(points)
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 })
    }

    return () => clearTimeout(timer)
  }, [points, map])

  return null
}

export default function AdminDispatchMap({
  professionals = [],
  bookings = [],
  serviceAreas = [],
}) {
  const [showClinicians, setShowClinicians] = useState(true)
  const [showBookings, setShowBookings] = useState(true)
  const [showZones, setShowZones] = useState(true)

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

  const mapCenter = allPoints[0] || DEFAULT_CENTER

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

      <div className="h-[420px] w-full overflow-hidden rounded-xl border border-slate-200">
        <MapContainer center={mapCenter} zoom={12} className="h-full w-full z-0">
          <TileLayer {...getMapTileConfig()} />
          <FitBounds points={allPoints} />

          {showZones &&
            mappedZones.map((zone) => (
              <Circle
                key={`zone-${zone.id}`}
                center={zone.coords}
                radius={zone.radiusMeters}
                pathOptions={{
                  color: '#0284c7',
                  fillColor: '#0ea5e9',
                  fillOpacity: 0.08,
                  weight: 1.5,
                }}
              >
                <Popup>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-slate-900">{zone.name}</p>
                    {zone.region && <p className="text-slate-600">Region: {zone.region}</p>}
                    <p className="text-sky-700 font-semibold">
                      Radius: {(zone.radiusMeters / 1000).toFixed(1)} km
                    </p>
                  </div>
                </Popup>
              </Circle>
            ))}

          {showClinicians &&
            accreditedClinicians.map((pro) => (
              <Marker key={`pro-${pro.id}`} position={pro.coords} icon={clinicianIcon}>
                <Popup>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-slate-900">{pro.name}</p>
                    <p className="text-slate-600">{pro.specialization || pro.profession}</p>
                    <p className="text-emerald-700 font-semibold">
                      Accredited · {pro.is_available ? 'Available' : 'Offline'}
                    </p>
                  </div>
                </Popup>
              </Marker>
            ))}

          {showBookings &&
            mappedBookings.map((booking) => (
              <Marker
                key={`booking-${booking.id}`}
                position={booking.coords}
                icon={bookingIcon}
              >
                <Popup>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-slate-900">
                      Visit #{booking.id} · {booking.status || 'pending'}
                    </p>
                    {booking.address && (
                      <p className="text-slate-600">{booking.address}</p>
                    )}
                    {booking.service?.name && (
                      <p className="text-orange-700 font-semibold">{booking.service.name}</p>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>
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