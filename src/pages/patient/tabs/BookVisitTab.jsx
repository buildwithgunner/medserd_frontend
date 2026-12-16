import { useState, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import StatusBadge from '../../../components/common/StatusBadge.jsx'

const DEFAULT_CENTER = [9.0765, 7.3986] // Abuja fallback

const pinIcon = L.divIcon({
  className: '',
  html: `<div style="width:20px;height:20px;border-radius:9999px;background:#e11d48;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,.35);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
})

function toNum(v) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function isValidLatLng(lat, lng) {
  return (
    lat !== null &&
    lng !== null &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  )
}

function MapSync({ center, showMap }) {
  const map = useMap()

  useEffect(() => {
    const t = setTimeout(() => {
      map.invalidateSize()
      if (center && isValidLatLng(center[0], center[1])) {
        map.setView(center, Math.max(map.getZoom(), 15))
      }
    }, 100)
    return () => clearTimeout(t)
  }, [map, center, showMap])

  return null
}

function ClickToPick({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

export default function BookVisitTab({
  professionals,
  services,
  bookingForm,
  setBookingForm,
  bookingErrors,
  submitting,
  bookingSuccess,
  onSubmit,
  onResetSuccess,
  onGoToBookings,
  onPayEscrow,
  payingBookingId = null,
}) {
  const [showMap, setShowMap] = useState(true)
  const [locStatus, setLocStatus] = useState(null)
  const [locLoading, setLocLoading] = useState(false)
  const [geocoding, setGeocoding] = useState(false)

  const lat = toNum(bookingForm.latitude)
  const lng = toNum(bookingForm.longitude)
  const hasCoords = isValidLatLng(lat, lng)
  const activeCenter = hasCoords ? [lat, lng] : DEFAULT_CENTER

  const setCoordinates = (newLat, newLng, statusMsg = '') => {
    setBookingForm((prev) => ({
      ...prev,
      latitude: Number(newLat.toFixed(6)),
      longitude: Number(newLng.toFixed(6)),
    }))
    if (statusMsg) setLocStatus({ type: 'ok', text: statusMsg })
  }

  const lookupAddressFromCoords = async (rLat, rLng) => {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      rLat
    )}&lon=${encodeURIComponent(rLng)}&zoom=18&addressdetails=1`

    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en' },
    })
    if (!res.ok) return null

    const data = await res.json()
    const a = data.address || {}

    // Prefer street-level details when available
    const parts = [
      a.house_number,
      a.road || a.pedestrian || a.footway || a.path,
      a.neighbourhood || a.suburb || a.quarter || a.residential || a.hamlet,
      a.city || a.town || a.village || a.county,
      a.state,
    ].filter(Boolean)

    // Use the more detailed version if we have enough parts, otherwise fall back
    return parts.length >= 2 ? parts.join(', ') : data.display_name || null
  } catch {
    return null
  }
}
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocStatus({
        type: 'err',
        text: 'Geolocation is not supported in this browser.',
      })
      return
    }

    setLocLoading(true)
    setLocStatus({ type: 'info', text: 'Detecting your current GPS location…' })
    setShowMap(true)

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const gLat = pos.coords.latitude
        const gLng = pos.coords.longitude
        const accuracy = Math.round(pos.coords.accuracy || 0)

        setCoordinates(
          gLat,
          gLng,
          `GPS pinned (±${accuracy}m accuracy). Looking up address…`
        )

        const resolvedAddress = await lookupAddressFromCoords(gLat, gLng)
        if (resolvedAddress) {
          setBookingForm((prev) => ({
            ...prev,
            address: resolvedAddress,
          }))
          setLocStatus({
            type: 'ok',
            text: `GPS pinned (±${accuracy}m) & address updated. Drag pin to fine-tune.`,
          })
        } else {
          setLocStatus({
            type: 'ok',
            text: `GPS pinned (±${accuracy}m). No street name found automatically—edit address or drag pin if needed.`,
          })
        }

        setLocLoading(false)
      },
      (err) => {
        setLocLoading(false)
        setLocStatus({
          type: 'err',
          text:
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied. Type your address or click the map to drop a pin.'
              : 'Could not get GPS signal. Type your address or click the map to drop a pin.',
        })
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    )
  }

  const handleLocateAddress = async () => {
    const query = (bookingForm.address || '').trim()
    if (!query) {
      setLocStatus({ type: 'err', text: 'Enter an address or landmark first.' })
      return
    }

    setGeocoding(true)
    setLocStatus({ type: 'info', text: 'Searching location on map…' })
    setShowMap(true)

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=ng&limit=1&q=${encodeURIComponent(
        query
      )}`
      const res = await fetch(url, {
        headers: { 'Accept-Language': 'en' },
      })
      const results = res.ok ? await res.json() : []

      if (Array.isArray(results) && results.length > 0) {
        const foundLat = Number(results[0].lat)
        const foundLng = Number(results[0].lon)
        setCoordinates(
          foundLat,
          foundLng,
          'Pin placed from address search. Drag the pin if you need a more exact spot.'
        )
      } else {
        setLocStatus({
          type: 'err',
          text: 'Address not found on map. Click directly on the map below to drop your pin.',
        })
      }
    } catch {
      setLocStatus({
        type: 'err',
        text: 'Map lookup failed. Click on the map below to set your pin manually.',
      })
    } finally {
      setGeocoding(false)
    }
  }

  if (bookingSuccess) {
    const isPaying = payingBookingId === bookingSuccess.id
    const selectedService = services.find(
      (s) => String(s.id) === String(bookingSuccess.service_id || bookingForm.service_id)
    )
    const displayAmount =
      bookingSuccess.total_amount ||
      bookingSuccess.amount ||
      selectedService?.base_price ||
      15000

    return (
      <div className="p-8 sm:p-12 text-center rounded-3xl bg-white border border-cw-border shadow-sm space-y-4 max-w-3xl mx-auto">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl font-bold mx-auto">
          ✓
        </div>
        <h2 className="text-2xl font-extrabold text-cw-heading">
          Home Visit Request Submitted!
        </h2>
        <p className="text-sm text-cw-muted max-w-md mx-auto leading-relaxed">
          Your visit request has been recorded with reference{' '}
          <strong>#{bookingSuccess.id}</strong>. Complete your escrow payment of{' '}
          <strong className="text-cw-heading">
            ₦{Number(displayAmount).toLocaleString()}
          </strong>{' '}
          now to lock in your appointment.
        </p>
        <div className="pt-2">
          <StatusBadge status={bookingSuccess.status || 'pending'} />
        </div>
        <div className="pt-4 flex flex-wrap justify-center gap-3">
          {onPayEscrow && bookingSuccess.id && (
            <button
              type="button"
              onClick={() => onPayEscrow(bookingSuccess.id)}
              disabled={isPaying}
              className="px-6 py-2.5 rounded-full text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 shadow-sm transition"
            >
              {isPaying
                ? 'Redirecting to Paystack…'
                : `Pay ₦${Number(displayAmount).toLocaleString()} to Secure Escrow 🔒`}
            </button>
          )}
          <button
            type="button"
            onClick={onGoToBookings}
            className="px-6 py-2.5 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-sm transition"
          >
            View My Bookings →
          </button>
          <button
            type="button"
            onClick={onResetSuccess}
            className="px-6 py-2.5 rounded-full text-xs font-semibold border border-cw-border bg-white text-cw-heading hover:bg-cw-bg-soft transition"
          >
            Request Another Visit
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
          Request a Home Medical Visit
        </h1>
        <p className="text-sm text-cw-muted mt-1">
          Select a verified clinical practitioner, specify your location, and
          describe your health concern.
        </p>
      </header>

      <form
        onSubmit={onSubmit}
        className="p-6 sm:p-8 rounded-3xl bg-white border border-cw-border shadow-xs space-y-5"
        noValidate
      >
        {/* Professional + Service */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="professional_id"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
            >
              Assigned Professional *
            </label>
            <select
              id="professional_id"
              required
              value={bookingForm.professional_id}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, professional_id: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            >
              <option value="">Select an approved clinician…</option>
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.specialization}
                  {p.hourly_rate
                    ? ` (₦${Number(p.hourly_rate).toLocaleString()}/hr)`
                    : ''}
                </option>
              ))}
            </select>
            {bookingErrors.professional_id && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {bookingErrors.professional_id[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="service_id"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
            >
              Medical Service / Category
            </label>
            <select
              id="service_id"
              value={bookingForm.service_id}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, service_id: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            >
              <option value="">Select a category (optional)…</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name || s.title}
                  {s.base_price
                    ? ` — ₦${Number(s.base_price).toLocaleString()}`
                    : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date & Time */}
        <div>
          <label
            htmlFor="scheduled_at"
            className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
          >
            Preferred Date & Time *
          </label>
          <input
            id="scheduled_at"
            type="datetime-local"
            required
            min={new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16)}
            value={bookingForm.scheduled_at}
            onChange={(e) =>
              setBookingForm({ ...bookingForm, scheduled_at: e.target.value })
            }
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />
          {bookingErrors.scheduled_at && (
            <p className="text-xs text-red-600 mt-1" role="alert">
              {bookingErrors.scheduled_at[0]}
            </p>
          )}
        </div>

        {/* Patient name + phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="patient_name"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
            >
              Patient Full Name *
            </label>
            <input
              id="patient_name"
              type="text"
              required
              value={bookingForm.patient_name}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, patient_name: e.target.value })
              }
              placeholder="e.g. John Doe"
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            />
            {bookingErrors.patient_name && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {bookingErrors.patient_name[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="patient_phone"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
            >
              Contact Phone Number *
            </label>
            <input
              id="patient_phone"
              type="tel"
              required
              value={bookingForm.patient_phone}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, patient_phone: e.target.value })
              }
              placeholder="+234 800 000 0000"
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            />
            {bookingErrors.patient_phone && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {bookingErrors.patient_phone[0]}
              </p>
            )}
          </div>
        </div>

        {/* Address + GPS / Map Pin Picker */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="address"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider"
            >
              Visit Residential Address *
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locLoading}
                className="px-3 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 disabled:opacity-60"
              >
                {locLoading ? 'Getting GPS…' : '📍 Use Current Location'}
              </button>
              <button
                type="button"
                onClick={handleLocateAddress}
                disabled={geocoding}
                className="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-cw-heading border border-cw-border hover:bg-slate-200 disabled:opacity-60"
              >
                {geocoding ? 'Locating…' : '🔎 Find on Map'}
              </button>
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className="px-3 py-1 rounded-full text-[11px] font-semibold text-cw-muted hover:text-cw-heading"
              >
                {showMap ? 'Hide Map' : 'Show Map'}
              </button>
            </div>
          </div>

          <input
            id="address"
            type="text"
            required
            value={bookingForm.address}
            onChange={(e) =>
              setBookingForm({ ...bookingForm, address: e.target.value })
            }
            placeholder="Apartment, building number, street, and district"
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />

          {bookingErrors.address && (
            <p className="text-xs text-red-600 mt-1" role="alert">
              {bookingErrors.address[0]}
            </p>
          )}

          {locStatus && (
            <p
              className={`text-xs ${
                locStatus.type === 'err'
                  ? 'text-red-600'
                  : locStatus.type === 'ok'
                  ? 'text-emerald-700'
                  : 'text-cw-muted'
              }`}
            >
              {locStatus.text}
            </p>
          )}

          {showMap && (
            <div className="rounded-2xl overflow-hidden border border-cw-border bg-slate-100">
              <div className="h-60 w-full">
                <MapContainer
                  center={activeCenter}
                  zoom={hasCoords ? 15 : 12}
                  className="h-full w-full z-0"
                  scrollWheelZoom
                >
                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapSync center={hasCoords ? [lat, lng] : null} showMap={showMap} />
                  <ClickToPick
                    onPick={(pLat, pLng) =>
                      setCoordinates(
                        pLat,
                        pLng,
                        `Pin set to ${pLat.toFixed(5)}, ${pLng.toFixed(5)}`
                      )
                    }
                  />
                  {hasCoords && (
                    <Marker
                      position={[lat, lng]}
                      icon={pinIcon}
                      draggable
                      eventHandlers={{
                        dragend(e) {
                          const markerPos = e.target.getLatLng()
                          setCoordinates(
                            markerPos.lat,
                            markerPos.lng,
                            `Pin moved to ${markerPos.lat.toFixed(5)}, ${markerPos.lng.toFixed(5)}`
                          )
                        },
                      }}
                    />
                  )}
                </MapContainer>
              </div>
              <div className="px-3.5 py-2 bg-slate-50 border-t border-cw-border flex flex-wrap items-center justify-between gap-2 text-[11px] text-cw-muted">
                <span>
                  Click anywhere on the map or drag the pin to mark the exact entrance.
                </span>
                <span className="font-mono text-cw-heading">
                  {hasCoords
                    ? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
                    : 'No pin dropped yet'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Concern description */}
        <div>
          <label
            htmlFor="concern_description"
            className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
          >
            Symptoms / Clinical Concern Description *
          </label>
          <textarea
            id="concern_description"
            required
            rows={4}
            value={bookingForm.concern_description}
            onChange={(e) =>
              setBookingForm({
                ...bookingForm,
                concern_description: e.target.value,
              })
            }
            placeholder="Please describe symptoms, duration, current medications, or requested nursing care…"
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 resize-y"
          />
          {bookingErrors.concern_description && (
            <p className="text-xs text-red-600 mt-1" role="alert">
              {bookingErrors.concern_description[0]}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md hover:shadow-lg transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? 'Submitting Request…' : 'Submit Home Visit Request →'}
        </button>
      </form>
    </div>
  )
}