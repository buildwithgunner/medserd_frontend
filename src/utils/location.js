// Shared geolocation, routing, ETA, and street-level reverse-geocoding helpers

const toRad = (deg) => (deg * Math.PI) / 180

export function toValidNumber(val) {
  if (val === null || val === undefined || val === '') return null
  const n = Number(val)
  return Number.isFinite(n) ? n : null
}

export function isValidCoords(lat, lng) {
  return (
    lat !== null &&
    lng !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  )
}

export function extractLatLng(source) {
  if (!source) return null
  const lat = toValidNumber(source.lat ?? source.latitude ?? source.user?.latitude)
  const lng = toValidNumber(source.lng ?? source.longitude ?? source.user?.longitude)
  if (!isValidCoords(lat, lng)) return null
  return { lat, lng }
}

export function formatEtaFromMinutes(durationMin, nowMs = Date.now()) {
  if (!durationMin || !Number.isFinite(durationMin)) return '—'
  const arrival = new Date(nowMs + durationMin * 60000)
  return arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function getStraightLineKm(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => typeof v !== 'number' || Number.isNaN(v))) {
    return null
  }
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Number((R * c).toFixed(1))
}

export async function getRoadRoute(fromLat, fromLng, toLat, toLng) {
  const fLat = toValidNumber(fromLat)
  const fLng = toValidNumber(fromLng)
  const tLat = toValidNumber(toLat)
  const tLng = toValidNumber(toLng)

  const fallbackKm =
    isValidCoords(fLat, fLng) && isValidCoords(tLat, tLng)
      ? getStraightLineKm(fLat, fLng, tLat, tLng)
      : null

  const fallback = {
    distanceKm: fallbackKm,
    durationMin: fallbackKm !== null ? Math.max(3, Math.round((fallbackKm / 28) * 60)) : null,
    coordinates:
      isValidCoords(fLat, fLng) && isValidCoords(tLat, tLng)
        ? [
            [fLat, fLng],
            [tLat, tLng],
          ]
        : [],
    isFallback: true,
  }

  if (fallbackKm === null) return fallback

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fLng},${fLat};${tLng},${tLat}?overview=full&geometries=geojson`
    const res = await fetch(url)
    if (!res.ok) return fallback
    const data = await res.json()
    const route = data.routes?.[0]
    if (!route) return fallback

    return {
      distanceKm: Number((route.distance / 1000).toFixed(1)),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      isFallback: false,
    }
  } catch {
    return fallback
  }
}

export async function lookupStreetAddress(lat, lon) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1`
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
    })
    if (!res.ok) return null
    const data = await res.json()
    const a = data.address || {}

    const parts = [
      a.house_number,
      a.road || a.pedestrian || a.footway || a.path || a.street,
      a.neighbourhood || a.suburb || a.quarter || a.residential || a.hamlet,
      a.city || a.town || a.village || a.county,
      a.state,
    ].filter(Boolean)

    return parts.length >= 2 ? parts.join(', ') : parts.join(', ') || data.display_name || null
  } catch {
    return null
  }
}