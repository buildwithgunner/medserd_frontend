import { useEffect, useRef, useState } from 'react'

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  'https://api.medserd.com/api/v1'
).replace(/\/+$/, '')

export function useLiveLocationBroadcast(initialOnline = false) {
  const [isOnline, setIsOnline] = useState(Boolean(initialOnline))
  const [status, setStatus] = useState(initialOnline ? 'Syncing location…' : 'Offline')
  const [coords, setCoords] = useState(null)
  const [error, setError] = useState('')
  const lastSentRef = useRef(0)

  useEffect(() => {
    if (!isOnline) return

    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by this browser.')
      setIsOnline(false)
      return
    }

    const token = localStorage.getItem('cw_token')

    const syncLocation = async (latitude, longitude) => {
      try {
        const res = await fetch(`${API_BASE}/professional/location`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ latitude, longitude, is_online: true }),
        })
        if (!res.ok) throw new Error('Sync failed')
        setError('')
        setStatus(`Live · Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
      } catch {
        setStatus('Connection weak — retrying location sync…')
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        setCoords({ latitude, longitude })

        const now = Date.now()
        if (now - lastSentRef.current >= 15000) {
          lastSentRef.current = now
          syncLocation(latitude, longitude)
        }
      },
      (geoErr) => {
        setError(geoErr.message || 'Location access denied. Please enable GPS permissions.')
        setStatus('Location blocked')
        setIsOnline(false)
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 15000,
      }
    )

    return () => {
      navigator.geolocation.clearWatch(watchId)
    }
  }, [isOnline])

  const toggleOnline = async () => {
    const nextState = !isOnline
    setError('')
    setIsOnline(nextState)

    if (nextState) {
      lastSentRef.current = 0
      setStatus('Requesting GPS…')
      return
    }

    setStatus('Offline')
    const token = localStorage.getItem('cw_token')
    await fetch(`${API_BASE}/professional/offline`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }).catch(() => {})
  }

  return { isOnline, toggleOnline, status, coords, error }
}