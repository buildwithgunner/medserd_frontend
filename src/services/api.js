// API service layer — centralised fetch wrapper for Medserd HomeVisit Platform

export const API_BASE = (
  import.meta.env.VITE_API_BASE ||
  import.meta.env.VITE_API_URL ||
  'https://api.medserd.com/api/v1'
).replace(/\/+$/, '')

export function unwrapList(response) {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.data?.data)) return response.data.data
  if (Array.isArray(response?.professionals)) return response.professionals
  if (Array.isArray(response?.services)) return response.services
  return []
}

export function getToken() {
  const candidates = [
    localStorage.getItem('cw_token'),
    localStorage.getItem('auth_token'),
    localStorage.getItem('token'),
  ]
  return candidates.find((t) => t && t !== 'undefined' && t !== 'null') || null
}

async function request(path, options = {}) {
  const token = getToken()
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  // Handle absolute URL or relative path through proxy
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`

  let res
  try {
    res = await fetch(url, { ...options, headers })
  } catch (err) {
    // If relative path fails, try fallback direct URL
    if (!path.startsWith('http') && !API_BASE.startsWith('http')) {
      res = await fetch(`${API_BASE}${path}`, { ...options, headers })
    } else {
      throw new Error(err.message || 'Network request failed. Is the backend server running?')
    }
  }

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    const msg =
      data.message ||
      (data.errors ? Object.values(data.errors).flat().join('. ') : `Request failed (${res.status})`)
    throw Object.assign(new Error(msg), { status: res.status, errors: data.errors })
  }

  return data
}

// ---- Auth ----
export const api = {
  auth: {
    register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    logout: () => request('/auth/logout', { method: 'POST' }),
    me: () => request('/auth/me'),
  },

  // ---- Public ----
  services: {
    list: () => request('/services'),
    show: (id) => request(`/services/${id}`),
  },
  professionals: {
    list: (params) => {
      const q = params ? '?' + new URLSearchParams(params).toString() : ''
      return request(`/professionals${q}`)
    },
    nearby: (params) => {
      const q = params ? '?' + new URLSearchParams(params).toString() : ''
      return request(`/professionals/nearby${q}`)
    },
    show: (id) => request(`/professionals/${id}`),
  },

  // ---- Bookings (shared) ----
  bookings: {
    list: (params) => {
      const q = params ? '?' + new URLSearchParams(params).toString() : ''
      return request(`/bookings${q}`)
    },
    create: (body) => request('/bookings', { method: 'POST', body: JSON.stringify(body) }),
    show: (id) => request(`/bookings/${id}`),
    updateStatus: (id, body) =>
      request(`/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  },

  // ---- Booking Messages (Chat) ----
  messages: {
    list: (bookingId) => request(`/bookings/${bookingId}/messages`),
    send: (bookingId, body) =>
      request(`/bookings/${bookingId}/messages`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },

 
 // ---- Payment / Escrow ----
  payment: {
    initializeEscrow: (body, idempotencyKey) =>
      request('/payment/initialize', {
        method: 'POST',
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
        body: JSON.stringify(body),
      }),
    verify: (body) =>
      request('/payments/paystack/verify', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    status: (reference) =>
      request(`/payments/${encodeURIComponent(reference)}/status`),
  },

  // ---- Notifications ----
  notifications: {
    list: () => request('/notifications'),
    markRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllRead: () => request('/notifications/mark-all-read', { method: 'POST' }),
  },

  // ---- Consultations ----
  consultations: {
    list: () => request('/consultations'),
    create: (body) => request('/consultations', { method: 'POST', body: JSON.stringify(body) }),
    show: (id) => request(`/consultations/${id}`),
    update: (id, body) =>
      request(`/consultations/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  },

  // ---- Patient ----
  patient: {
    dashboard: () => request('/patient/dashboard'),
    updateProfile: (body) =>
      request('/patient/profile', { method: 'PATCH', body: JSON.stringify(body) }),
    cancelBooking: (id) => request(`/patient/bookings/${id}/cancel`, { method: 'PATCH' }),
  },

  // ---- Professional ----
  professional: {
    profile: () => request('/professional/profile'),
    updateProfile: (body) =>
      request('/professional/profile', { method: 'PUT', body: JSON.stringify(body) }),
    bookings: (params) => {
      const q = params ? '?' + new URLSearchParams(params).toString() : ''
      return request(`/professional/bookings${q}`)
    },
    updateBookingStatus: (id, body) =>
      request(`/professional/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    confirmArrival: (id) =>
      request(`/professional/bookings/${id}/arrive`, {
        method: 'POST',
      }),
  },

  // ---- Admin ----
  admin: {
    stats: () => request('/admin/stats'),
    professionals: (params) => {
      const q = params ? '?' + new URLSearchParams(params).toString() : ''
      return request(`/admin/professionals${q}`)
    },
    pendingProfessionals: () => request('/admin/professionals/pending'),
    showProfessional: (id) => request(`/admin/professionals/${id}`),
    approveProfessional: (id) =>
      request(`/admin/professionals/${id}/approve`, { method: 'POST' }),
    rejectProfessional: (id, body) =>
      request(`/admin/professionals/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    suspendProfessional: (id) =>
      request(`/admin/professionals/${id}/suspend`, { method: 'POST' }),
    reactivateProfessional: (id) =>
      request(`/admin/professionals/${id}/reactivate`, { method: 'POST' }),
    patients: (params) => {
      const q = params ? '?' + new URLSearchParams(params).toString() : ''
      return request(`/admin/patients${q}`)
    },
    showPatient: (id) => request(`/admin/patients/${id}`),
    bookings: (params) => {
      const q = params ? '?' + new URLSearchParams(params).toString() : ''
      return request(`/admin/bookings${q}`)
    },
    services: () => request('/admin/services'),
    storeService: (body) =>
      request('/admin/services', { method: 'POST', body: JSON.stringify(body) }),
    updateService: (id, body) =>
      request(`/admin/services/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    serviceAreas: () => request('/admin/service-areas'),
    createServiceArea: (body) =>
      request('/admin/service-areas', { method: 'POST', body: JSON.stringify(body) }),
    updateServiceArea: (id, body) =>
      request(`/admin/service-areas/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteServiceArea: (id) =>
      request(`/admin/service-areas/${id}`, { method: 'DELETE' }),
  },
}

export default api