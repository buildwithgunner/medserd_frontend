const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return ''
  const mins = Math.round(seconds / 60)
  if (mins < 60) return `${mins} min`
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  return rem ? `${hrs} hr ${rem} min` : `${hrs} hr`
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return ''
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

export async function fetchDrivingRoute(origin, destination, signal) {
  if (!MAPBOX_TOKEN || !origin || !destination) return null

  const coords = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`
  const url =
    `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${coords}` +
    `?geometries=geojson&overview=full&access_token=${encodeURIComponent(MAPBOX_TOKEN)}`

  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Directions request failed (${res.status})`)

  const data = await res.json()
  const route = data?.routes?.[0]
  if (!route?.geometry) return null

  return {
    routeGeoJson: {
      type: 'Feature',
      properties: {},
      geometry: route.geometry,
    },
    etaText: formatDuration(route.duration),
    distanceText: formatDistance(route.distance),
    durationSeconds: route.duration,
    distanceMeters: route.distance,
  }
}