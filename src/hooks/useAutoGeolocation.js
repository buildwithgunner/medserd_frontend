import { useCallback, useEffect, useRef, useState } from 'react'
import { isValidCoords } from '../utils/location.js'

export function useAutoGeolocation({ onCoords, enabled = true } = {}) {
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState('')
  const onCoordsRef = useRef(onCoords)
  onCoordsRef.current = onCoords

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocError('Location is not supported in this browser.')
      return
    }
    setLocating(true)
    setLocError('')

    const handleSuccess = (pos) => {
      const lat = Number(pos?.coords?.latitude?.toFixed?.(6))
      const lng = Number(pos?.coords?.longitude?.toFixed?.(6))
      setLocating(false)
      if (!isValidCoords(lat, lng)) {
        setLocError('Could not determine a valid location. Please try again.')
        return
      }
      setLocError('')
      onCoordsRef.current?.({ lat, lng })
    }

    const handleFinalError = (err) => {
      setLocating(false)
      if (err?.code === 1 || err?.code === err?.PERMISSION_DENIED) {
        setLocError('Enable location in browser settings to sort by nearest.')
      } else {
        setLocError('Could not access GPS. You can still browse all approved clinicians below.')
      }
    }

    navigator.geolocation.getCurrentPosition(
      handleSuccess,
      (err) => {
        if (err?.code === 1 || err?.code === err?.PERMISSION_DENIED) {
          handleFinalError(err)
          return
        }
        // Fallback for mobile/indoor timeouts where high-accuracy GPS is unavailable
        navigator.geolocation.getCurrentPosition(handleSuccess, handleFinalError, {
          enableHighAccuracy: false,
          maximumAge: 300000,
          timeout: 15000,
        })
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    )
  }, [])

  useEffect(() => {
    if (!enabled) return
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return

    let active = true
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (active && status?.state === 'granted') {
          requestLocation()
        }
      })
      .catch(() => {
        // Ignore browsers that do not support geolocation permissions query
      })

    return () => {
      active = false
    }
  }, [enabled, requestLocation])

  return { locating, locError, setLocError, requestLocation }
}
