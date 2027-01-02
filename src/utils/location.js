// Shared geolocation, routing, ETA, map tile, and street-level reverse-geocoding helpers

const DEFAULT_CARTO_API_KEY = 'cb1_5rmz_1_6ddc6a4b17d08d87800e3b08'

const MAP_TILE_STYLES = {
  clean: 'light_nolabels',
  voyager: 'voyager',
}

export function getMapTileConfig(variant = 'clean') {
  const cartoKey = (import.meta.env.VITE_CARTO_API_KEY ?? DEFAULT_CARTO_API_KEY).trim()
  const style = MAP_TILE_STYLES[variant] ?? MAP_TILE_STYLES.clean

  if (cartoKey) {
    return {
      url: `https://basemaps.cartocdn.com/rastertiles/${style}/{z}/{x}/{y}.png?key=${encodeURIComponent(
        cartoKey
      )}`,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    }
  }

  return {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }
}

const toRad = (deg) => (deg * Math.PI) / 180

export function toValidNumber(val) {
  if (val === null || val === undefined || val === '') return null
  const n = Number(val)
  return Number.isFinite(n) ? n : null
}

export const MAX_LOCAL_DISPATCH_KM = 150
export const DEFAULT_ABUJA_COORDS = [7.4893, 9.0579] // [lng, lat]
export const DEFAULT_KEFFI_COORDS = [7.8736, 8.8471] // [lng, lat]

export function isValidCoords(lat, lng) {
  return (
    lat !== null &&
    lng !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001)
  )
}

export function isValidCoord(coord) {
  if (!coord) return false
  if (Array.isArray(coord)) {
    const [a, b] = coord
    return isValidCoords(toValidNumber(a), toValidNumber(b))
  }
  const lat = toValidNumber(coord.lat ?? coord.latitude)
  const lng = toValidNumber(coord.lng ?? coord.longitude)
  return isValidCoords(lat, lng)
}

export function haversineKm(a, b) {
  const lat1 = toValidNumber(Array.isArray(a) ? a[0] : a?.lat ?? a?.latitude)
  const lon1 = toValidNumber(Array.isArray(a) ? a[1] : a?.lng ?? a?.longitude)
  const lat2 = toValidNumber(Array.isArray(b) ? b[0] : b?.lat ?? b?.latitude)
  const lon2 = toValidNumber(Array.isArray(b) ? b[1] : b?.lng ?? b?.longitude)
  if (!isValidCoords(lat1, lon1) || !isValidCoords(lat2, lon2)) return null
  return getStraightLineKm(lat1, lon1, lat2, lon2)
}

export function extractLatLng(source) {
  if (!source) return null
  const lat = toValidNumber(source.lat ?? source.latitude ?? source.user?.latitude)
  const lng = toValidNumber(source.lng ?? source.longitude ?? source.user?.longitude)
  if (!isValidCoords(lat, lng)) return null
  return { lat, lng }
}

export function estimateTravelMinutes(distanceKm) {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(Number(distanceKm))) {
    return null
  }
  return Math.max(3, Math.round((Number(distanceKm) / 28) * 60))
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

const ROUTE_CACHE_TTL_MS = 5 * 60 * 1000
const GEOCODE_CACHE_TTL_MS = 10 * 60 * 1000
const ROUTE_CACHE = new Map()
const ROUTE_INFLIGHT = new Map()
const GEOCODE_CACHE = new Map()

export function shouldAcceptGpsFix(
  currentFix,
  nextFix,
  { maxAccuracyMeters = 250, minDriftMeters = 10 } = {}
) {
  if (!nextFix || !isValidCoords(toValidNumber(nextFix.lat), toValidNumber(nextFix.lng))) {
    return false
  }
  const nextAcc = toValidNumber(nextFix.accuracy)
  if (!currentFix) {
    return nextAcc === null || nextAcc <= maxAccuracyMeters * 4
  }

  const curAcc = toValidNumber(currentFix.accuracy)
  if (nextAcc !== null && curAcc !== null) {
    if (nextAcc > maxAccuracyMeters && curAcc <= maxAccuracyMeters) {
      return false
    }
    if (curAcc <= 60 && nextAcc > curAcc * 2.5) {
      return false
    }
  }

  const km = getStraightLineKm(
    Number(currentFix.lat),
    Number(currentFix.lng),
    Number(nextFix.lat),
    Number(nextFix.lng)
  )
  const meters = km !== null ? km * 1000 : null
  const accuracyImproved =
    nextAcc !== null && curAcc !== null && nextAcc < curAcc * 0.7

  if (meters !== null && meters < minDriftMeters && !accuracyImproved) {
    return false
  }

  return true
}

export async function getRoadRoute(fromLat, fromLng, toLat, toLng, options = {}) {
  const { signal } = options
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
    durationMin: estimateTravelMinutes(fallbackKm),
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

  const cacheKey = `${fLat.toFixed(4)},${fLng.toFixed(4)}->${tLat.toFixed(4)},${tLng.toFixed(4)}`
  const cached = ROUTE_CACHE.get(cacheKey)
  if (cached && Date.now() - cached.ts < ROUTE_CACHE_TTL_MS) {
    return cached.value
  }

  if (!signal && ROUTE_INFLIGHT.has(cacheKey)) {
    return ROUTE_INFLIGHT.get(cacheKey)
  }

  const fetchPromise = (async () => {
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${fLng},${fLat};${tLng},${tLat}?overview=full&geometries=geojson`
      const res = await fetch(url, signal ? { signal } : undefined)
      if (!res.ok) return fallback
      const data = await res.json()
      const route = data.routes?.[0]
      if (!route) return fallback

      const result = {
        distanceKm: Number((route.distance / 1000).toFixed(1)),
        durationMin: Math.max(1, Math.round(route.duration / 60)),
        coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        isFallback: false,
      }
      ROUTE_CACHE.set(cacheKey, { ts: Date.now(), value: result })
      return result
    } catch {
      return fallback
    } finally {
      ROUTE_INFLIGHT.delete(cacheKey)
    }
  })()

  if (!signal) {
    ROUTE_INFLIGHT.set(cacheKey, fetchPromise)
  }

  return fetchPromise
}

export async function lookupStreetAddress(lat, lon) {
  const nLat = toValidNumber(lat)
  const nLon = toValidNumber(lon)
  if (!isValidCoords(nLat, nLon)) return null

  const cacheKey = `rev:${nLat.toFixed(4)},${nLon.toFixed(4)}`
  const cached = GEOCODE_CACHE.get(cacheKey)
  if (cached && Date.now() - cached.ts < GEOCODE_CACHE_TTL_MS) {
    return cached.value
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      nLat
    )}&lon=${encodeURIComponent(nLon)}&zoom=18&addressdetails=1`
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

    const resolved =
      parts.length >= 2 ? parts.join(', ') : parts.join(', ') || data.display_name || null
    if (resolved) {
      GEOCODE_CACHE.set(cacheKey, { ts: Date.now(), value: resolved })
    }
    return resolved
  } catch {
    return null
  }
}

export function resolveProfessionalOrigin(prof) {
  if (!prof) return null

  const direct = extractLatLng({
    lat: prof.origin_lat ?? prof.lat ?? prof.latitude ?? prof.user?.latitude,
    lng: prof.origin_lng ?? prof.lng ?? prof.longitude ?? prof.user?.longitude,
  })
  if (direct) {
    return {
      ...direct,
      label: prof.origin_label || prof.name || 'Clinician',
      sourceType: prof.origin_source || 'clinician',
    }
  }

  const areas = prof.serviceAreas || prof.service_areas || []
  for (const area of areas) {
    const areaCoords = extractLatLng(area)
    if (areaCoords) {
      return {
        ...areaCoords,
        label: area.name ? `${area.name} Base` : 'Service Base',
        sourceType: 'area',
        radiusKm: toValidNumber(area.radius_km ?? area.radius) ?? 10,
      }
    }
  }

  return null
}

export function enrichProfessionalsWithProximity(professionals = [], patientCoords = null) {
  const hasPatient =
    patientCoords && isValidCoords(toValidNumber(patientCoords.lat), toValidNumber(patientCoords.lng))
  const pLat = hasPatient ? Number(patientCoords.lat) : null
  const pLng = hasPatient ? Number(patientCoords.lng) : null

  return [...professionals]
    .map((prof) => {
      const origin = resolveProfessionalOrigin(prof)
      const areas = prof.serviceAreas || prof.service_areas || []

      let bestDist = toValidNumber(prof.distance_km)
      let bestOrigin = origin
      let isInArea = false

      if (hasPatient) {
        if (origin) {
          const d = getStraightLineKm(origin.lat, origin.lng, pLat, pLng)
          if (d !== null) {
            bestDist = d
            isInArea = d <= (origin.radiusKm ?? 10)
          }
        }
        for (const area of areas) {
          const aCoords = extractLatLng(area)
          if (!aCoords) continue
          const d = getStraightLineKm(aCoords.lat, aCoords.lng, pLat, pLng)
          if (d !== null && (bestDist === null || d < bestDist)) {
            bestDist = d
            bestOrigin = {
              ...aCoords,
              label: area.name ? `${area.name} Base` : 'Service Base',
              sourceType: 'area',
              radiusKm: toValidNumber(area.radius_km ?? area.radius) ?? 10,
            }
            isInArea = d <= (toValidNumber(area.radius_km ?? area.radius) ?? 10)
          }
        }
      }

      const etaMin =
        bestDist !== null
          ? toValidNumber(prof.estimated_eta_min) ?? estimateTravelMinutes(bestDist)
          : null

      return {
        ...prof,
        _origin: bestOrigin,
        _distanceKm: bestDist,
        _etaMin: etaMin,
        _isInArea: isInArea,
      }
    })
    .sort((a, b) => {
      if (a._isInArea !== b._isInArea) return a._isInArea ? -1 : 1
      if (a._distanceKm !== null && b._distanceKm !== null) return a._distanceKm - b._distanceKm
      if (a._distanceKm !== null) return -1
      if (b._distanceKm !== null) return 1
      return Number(b.rating || 0) - Number(a.rating || 0)
    })
}

export function parseLocateGuide(booking) {
  const fullAddress = [booking?.address, booking?.city, booking?.state].filter(Boolean).join(', ')
  const landmarkCues = []

  if (booking?.landmark) landmarkCues.push(booking.landmark)
  if (booking?.notes) {
    const landmarkMatch = String(booking.notes).match(/landmark[:\s-]+([^|\n]+)/i)
    if (landmarkMatch?.[1]) landmarkCues.push(landmarkMatch[1].trim())
  }
  if (fullAddress) {
    const parts = fullAddress.split(',').map((s) => s.trim()).filter(Boolean)
    if (parts.length > 2) {
      landmarkCues.push(...parts.slice(2))
    }
  }

  return {
    streetAddress: fullAddress || 'Address not provided',
    cues: [...new Set(landmarkCues)].filter(Boolean),
  }
}

export async function geocodeAddress(addressQuery) {
  const q = String(addressQuery || '').trim()
  if (!q) return null
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
    })
    if (!res.ok) return null
    const list = await res.json()
    const first = Array.isArray(list) ? list[0] : null
    if (!first) return null
    const lat = toValidNumber(first.lat)
    const lng = toValidNumber(first.lon)
    if (!isValidCoords(lat, lng)) return null
    return { lat, lng }
  } catch {
    return null
  }
}

/**
 * Resolve patient origin coordinates using exact priority:
 * 1) Fresh browser GPS coordinates
 * 2) User-dragged / selected map pin
 * 3) Saved profile latitude & longitude
 * 4) Geocoded profile address/city fallback
 */
export function resolvePatientOrigin({
  gpsCoords = null,
  pinCoords = null,
  user = null,
  geocodedCoords = null,
} = {}) {
  const gps = extractLatLng(gpsCoords)
  if (gps) return { ...gps, source: 'gps' }

  const pin = extractLatLng(pinCoords)
  if (pin) return { ...pin, source: 'pin' }

  const profile = extractLatLng(user)
  if (profile) return { ...profile, source: 'profile' }

  const geocoded = extractLatLng(geocodedCoords)
  if (geocoded) return { ...geocoded, source: 'geocoded' }

  return null
}

export function resolveStorageUrl(value, apiBase = '') {
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  const origin = String(apiBase || '').replace(/\/api\/v1\/?$/, '')
  const cleaned = String(value).replace(/^\/+/, '').replace(/^storage\//, '')
  return `${origin}/storage/${cleaned}`
}

export function dedupeProfessionals(list = []) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const result = []

  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const key =
      item.id != null
        ? `id:${item.id}`
        : item.user_id != null
        ? `uid:${item.user_id}`
        : `name:${String(item.name || '').trim().toLowerCase()}|${String(
            item.profession || item.specialization || ''
          )
            .trim()
            .toLowerCase()}`

    if (seen.has(key)) continue
    seen.add(key)
    result.push(item)
  }

  return result
}