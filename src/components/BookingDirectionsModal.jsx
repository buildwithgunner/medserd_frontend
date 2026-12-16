import React, { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'

function toValidNumber(val) {
  if (val === null || val === undefined || val === '') return null
  const n = Number(val)
  return Number.isFinite(n) ? n : null
}

function isValidCoords(lat, lng) {
  return (
    lat !== null &&
    lng !== null &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  )
}

// Straight-line distance (Haversine) in kilometers
function getStraightLineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371 // Earth radius in km

  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Number((R * c).toFixed(1))
}

const patientIcon = L.divIcon({
  className: '',
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#e11d48;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,.35);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

const clinicianIcon = L.divIcon({
  className: '',
  html: `<div style="width:16px;height:16px;border-radius:9999px;background:#0284c7;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,.35);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

function FitMapView({ bookingPos, clinicianPos }) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
      if (bookingPos && clinicianPos) {
        map.fitBounds([bookingPos, clinicianPos], { padding: [45, 45], maxZoom: 15 })
      } else if (bookingPos) {
        map.setView(bookingPos, 15)
      }
    }, 120)

    return () => clearTimeout(timer)
  }, [map, bookingPos, clinicianPos])

  return null
}

export default function BookingDirectionsModal({ booking, clinicianLocation, onClose }) {
  const [copied, setCopied] = useState(false)

  if (!booking) return null

  const bLat = toValidNumber(booking.latitude ?? booking.lat)
  const bLng = toValidNumber(booking.longitude ?? booking.lng)
  const hasBookingCoords = isValidCoords(bLat, bLng)
  const bookingPos = hasBookingCoords ? [bLat, bLng] : null

  const cLat = toValidNumber(clinicianLocation?.latitude ?? clinicianLocation?.lat)
  const cLng = toValidNumber(clinicianLocation?.longitude ?? clinicianLocation?.lng)
  const hasClinicianCoords = isValidCoords(cLat, cLng)
  const clinicianPos = hasClinicianCoords ? [cLat, cLng] : null

  const fullAddress = [booking.address, booking.city, booking.state].filter(Boolean).join(', ')

  // Calculate straight-line distance
  const distanceKm =
    bookingPos && clinicianPos
      ? getStraightLineKm(clinicianPos[0], clinicianPos[1], bookingPos[0], bookingPos[1])
      : null

  const copyText = hasBookingCoords
    ? `${fullAddress ? `${fullAddress} — ` : ''}${bLat}, ${bLng}`
    : fullAddress

  const destinationParam = hasBookingCoords
    ? `${bLat},${bLng}`
    : encodeURIComponent(fullAddress || '')

  const originParam = hasClinicianCoords ? `&origin=${cLat},${cLng}` : ''
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1${originParam}&destination=${destinationParam}`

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Booking Location · #{booking.id}
            </h3>
            <p className="text-xs text-slate-500">
              {fullAddress || 'Address not provided'}
              {hasBookingCoords ? ` (${bLat.toFixed(5)}, ${bLng.toFixed(5)})` : ''}
            </p>

            {/* Distance */}
            {distanceKm !== null && (
              <p className="mt-1 text-xs font-semibold text-sky-700">
                ≈ {distanceKm} km away (straight-line)
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        {/* Map */}
        <div className="h-80 w-full bg-slate-100">
          {bookingPos ? (
            <MapContainer
              center={bookingPos}
              zoom={15}
              className="h-full w-full z-0"
              scrollWheelZoom
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FitMapView bookingPos={bookingPos} clinicianPos={clinicianPos} />

              <Marker position={bookingPos} icon={patientIcon}>
                <Popup>
                  <strong>Patient Location</strong>
                  <br />
                  {fullAddress || `${bLat}, ${bLng}`}
                </Popup>
              </Marker>

              {clinicianPos && (
                <>
                  <Marker position={clinicianPos} icon={clinicianIcon}>
                    <Popup>
                      <strong>Your Location</strong>
                      <br />
                      {cLat.toFixed(5)}, {cLng.toFixed(5)}
                    </Popup>
                  </Marker>
                  <Polyline
                    positions={[clinicianPos, bookingPos]}
                    pathOptions={{ color: '#0284c7', weight: 3, dashArray: '6 6' }}
                  />
                </>
              )}
            </MapContainer>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No GPS coordinates saved for this booking
              </p>
              <p className="mt-1 text-xs text-slate-500">
                You can still copy the text address or open Google Maps to search by address.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
              Patient pin
            </span>
            {clinicianPos && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
                Your pin
              </span>
            )}
            {distanceKm !== null && (
              <span className="font-semibold text-sky-700">≈ {distanceKm} km</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {copyText && (
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copied ? 'Copied!' : 'Copy Address'}
              </button>
            )}

            {(hasBookingCoords || fullAddress) && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Open in Google Maps ↗
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}