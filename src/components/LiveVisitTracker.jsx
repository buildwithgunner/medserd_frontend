import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { MessageSquare, Phone, Clock, CheckCircle2, Navigation } from 'lucide-react'
import { api } from '../services/api.js'
import StatusBadge from './common/StatusBadge.jsx'
import {
  extractLatLng,
  formatEtaFromMinutes,
  getMapTileConfig,
  getRoadRoute,
  resolveProfessionalOrigin,
} from '../utils/location.js'
import {
  createBookingLiveChannel,
  useInterpolatedPosition,
} from '../utils/liveTracking.js'
import { formatProfessionalName } from '../utils/professions.js'

const clinicianIcon = L.divIcon({
  className: '',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9999px;background:#ffffff;border:3px solid #14532d;box-shadow:0 3px 10px rgba(0,0,0,0.28);font-size:15px;">🩺</div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
})

const patientPinIcon = L.divIcon({
  className: '',
  html: `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:#15803d;color:#ffffff;padding:4px 9px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.22);margin-bottom:4px;">
        Your pin
      </div>
      <div style="width:16px;height:16px;border-radius:9999px;background:#ffffff;border:5px solid #15803d;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
})

function FitTrackerBounds({ points }) {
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
  }, [map, points])

  return null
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

  useEffect(() => {
    setLiveBooking(initialBooking)
  }, [initialBooking])

  const bookingId = liveBooking?.id
  const status = liveBooking?.status || 'pending'

  // Adaptive live-tracking channel while pending or confirmed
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

  useEffect(() => {
    if (!patientCoords || !clinicianOrigin) return
    const controller = new AbortController()

    getRoadRoute(
      clinicianOrigin.lat,
      clinicianOrigin.lng,
      patientCoords.lat,
      patientCoords.lng,
      { signal: controller.signal }
    ).then((res) => {
      if (controller.signal.aborted) return
      setRoute(res)
      setEtaLabel(formatEtaFromMinutes(res.durationMin))
    })

    return () => {
      controller.abort()
    }
  }, [patientCoords, clinicianOrigin])

  const boundsPoints = useMemo(() => {
    if (route?.coordinates?.length > 1) return route.coordinates
    return [
      ...(clinicianOrigin ? [[clinicianOrigin.lat, clinicianOrigin.lng]] : []),
      ...(patientCoords ? [[patientCoords.lat, patientCoords.lng]] : []),
    ]
  }, [route, clinicianOrigin, patientCoords])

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
      {(patientCoords || clinicianOrigin) && (
        <div className="relative h-64 sm:h-72 w-full bg-slate-100">
          <MapContainer
            center={
              patientCoords
                ? [patientCoords.lat, patientCoords.lng]
                : [clinicianOrigin.lat, clinicianOrigin.lng]
            }
            zoom={15}
            className="h-full w-full z-0"
            zoomControl={false}
          >
            <TileLayer {...getMapTileConfig()} />
            <FitTrackerBounds points={boundsPoints} />

            {animatedClinicianPos && (
              <Marker
                position={animatedClinicianPos}
                icon={clinicianIcon}
              >
                <Popup>{profName} (Clinician)</Popup>
              </Marker>
            )}

            {patientCoords && (
              <Marker
                position={[patientCoords.lat, patientCoords.lng]}
                icon={patientPinIcon}
              >
                <Popup>{liveBooking.address || 'Your pinned location'}</Popup>
              </Marker>
            )}

            {route?.coordinates?.length > 1 && (
              <Polyline
                positions={route.coordinates}
                pathOptions={{
                  color: '#14532d',
                  weight: 4,
                  opacity: 0.9,
                  dashArray: route.isFallback ? '8 8' : undefined,
                }}
              />
            )}
          </MapContainer>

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
