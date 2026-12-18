import { useEffect, useRef, useState } from 'react'

/**
 * Smoothly interpolate [lat, lng] coordinates between updates using requestAnimationFrame.
 */
export function useInterpolatedPosition(targetCoords, durationMs = 900) {
  const [position, setPosition] = useState(() =>
    targetCoords ? [targetCoords.lat, targetCoords.lng] : null
  )
  const currentRef = useRef(position)

  useEffect(() => {
    if (!targetCoords || targetCoords.lat == null || targetCoords.lng == null) {
      return
    }

    const end = [Number(targetCoords.lat), Number(targetCoords.lng)]
    const start = currentRef.current

    if (!start || (start[0] === end[0] && start[1] === end[1])) {
      currentRef.current = end
      setPosition(end)
      return
    }

    let rafId = null
    const startedAt = performance.now()

    const step = (now) => {
      const t = Math.min(1, (now - startedAt) / durationMs)
      const eased = 1 - (1 - t) * (1 - t)
      const next = [
        start[0] + (end[0] - start[0]) * eased,
        start[1] + (end[1] - start[1]) * eased,
      ]
      currentRef.current = next
      setPosition(next)

      if (t < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [targetCoords?.lat, targetCoords?.lng, durationMs])

  return position
}

/**
 * Adaptive live-tracking channel (visibility-aware polling with exponential backoff,
 * structured as a transport interface ready for SSE/WebSocket swap-in).
 */
export function createBookingLiveChannel({
  bookingId,
  status,
  fetchBooking,
  onUpdate,
}) {
  let stopped = false
  let timerId = null
  let failures = 0

  const getBaseInterval = () => {
    if (status === 'confirmed' || status === 'en_route') return 4000
    if (status === 'pending') return 8000
    return 15000
  }

  const scheduleNext = () => {
    if (stopped) return
    const base = getBaseInterval()
    const delay = Math.min(30000, base * Math.pow(2, failures))
    timerId = setTimeout(tick, delay)
  }

  const tick = async () => {
    if (stopped) return
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      scheduleNext()
      return
    }

    try {
      const fresh = await fetchBooking(bookingId)
      failures = 0
      if (!stopped && fresh?.id) {
        onUpdate(fresh)
      }
    } catch {
      failures = Math.min(4, failures + 1)
    } finally {
      scheduleNext()
    }
  }

  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && !stopped) {
      if (timerId) clearTimeout(timerId)
      tick()
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility)
  }
  scheduleNext()

  return {
    unsubscribe() {
      stopped = true
      if (timerId) clearTimeout(timerId)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
    },
  }
}
