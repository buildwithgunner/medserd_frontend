import { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../../../services/api.js'
import { useAuth } from '../../../context/AuthContext.jsx'
import StatusBadge from '../../../components/common/StatusBadge.jsx'
import EmptyState from '../../../components/common/EmptyState.jsx'
import LiveVisitTracker from '../../../components/LiveVisitTracker.jsx'

export function ChatModal({ bookingId, onClose }) {
  const { user } = useAuth()
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [fetchError, setFetchError] = useState(null)
  const messagesEndRef = useRef(null)
  const isMounted = useRef(true)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const fetchMessages = useCallback(async () => {
    if (!bookingId) return
    try {
      const res = await api.messages.list(bookingId)
      if (!isMounted.current) return

      const list = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.data)
        ? res.data.data
        : []
      setMessages(list)
      setFetchError(null)
      scrollToBottom()
    } catch (err) {
      console.error('Failed to load messages', err)
      if (err.status === 429) {
        setFetchError('Too many requests – slowing down…')
      }
    }
  }, [bookingId])

  useEffect(() => {
    isMounted.current = true

    const run = () => {
      if (document.visibilityState === 'visible') {
        fetchMessages()
      }
    }

    run()
    const interval = setInterval(run, 20000)
    document.addEventListener('visibilitychange', run)

    return () => {
      isMounted.current = false
      clearInterval(interval)
      document.removeEventListener('visibilitychange', run)
    }
  }, [fetchMessages])

  const handleSendMessage = async (e) => {
    e.preventDefault()
    if (!newMessage.trim() || loading) return

    setLoading(true)
    try {
      const res = await api.messages.send(bookingId, { body: newMessage })
      const newMsg = res?.data || res?.data?.data || res
      setMessages((prev) => [...prev, newMsg])
      setNewMessage('')
      scrollToBottom()
    } catch (err) {
      alert(err.message || 'Failed to send message.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-end z-50">
      <div className="bg-white w-full max-w-lg h-full flex flex-col shadow-2xl border-l border-cw-border">
        <div className="p-4 border-b border-cw-border flex items-center justify-between bg-cw-bg-soft">
          <div>
            <h3 className="font-extrabold text-cw-heading text-sm">
              Secure Visit Consultation Chat
            </h3>
            <p className="text-[11px] text-cw-muted">Protected by Medserd ChatShield 🛡️</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-cw-muted hover:bg-slate-200 text-xs font-bold"
          >
            ✕ Close
          </button>
        </div>

        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-[11px] text-amber-800 flex items-center gap-2">
          <span>⚠️</span>
          <span>
            Never share phone numbers or make off-platform payments. Your escrow is
            protected only within Medserd.
          </span>
        </div>

        {fetchError && (
          <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-[11px] text-red-700">
            {fetchError}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
          {messages.length === 0 ? (
            <div className="text-center py-12 text-cw-muted text-xs">
              No messages yet. Send a message to start coordinating your visit!
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.sender_id === user?.id
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[10px] text-cw-muted mb-0.5 px-1">
                    {m.sender?.name || 'User'} •{' '}
                    {new Date(m.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <div
                    className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-xs shadow-xs ${
                      isMe
                        ? 'bg-cw-primary text-white rounded-br-none'
                        : 'bg-white text-cw-heading border border-cw-border rounded-bl-none'
                    }`}
                  >
                    {m.body}
                  </div>
                </div>
              )
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSendMessage} className="p-3 border-t border-cw-border bg-white flex gap-2">
          <input
            type="text"
            placeholder="Type your message securely..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-xl border border-cw-border text-xs focus:outline-none focus:border-cw-primary"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-cw-primary text-white font-bold text-xs disabled:opacity-60"
          >
            {loading ? 'Sending...' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function BookingsTab({
  filteredBookings = [],
  bookingFilter = 'all',
  setBookingFilter = () => {},
  onCancelBooking = () => {},
  onNewRequest = () => {},
  onPayEscrow = () => {},
  payingBookingId = null,
}) {
  const [activeChatBookingId, setActiveChatBookingId] = useState(null)
  const [trackingBooking, setTrackingBooking] = useState(null)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cw-heading">My Home Visits</h1>
          <p className="text-xs text-cw-muted">Manage and track your home care appointments</p>
        </div>
        <button
          onClick={onNewRequest}
          className="px-4 py-2.5 rounded-xl bg-cw-primary text-white font-bold text-xs hover:bg-cw-primary-hover"
        >
          + Request New Visit
        </button>
      </div>

      <div className="flex gap-2 border-b border-cw-border pb-2 overflow-x-auto">
        {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((filter) => (
          <button
            key={filter}
            onClick={() => setBookingFilter(filter)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize whitespace-nowrap ${
              bookingFilter === filter
                ? 'bg-cw-primary text-white'
                : 'bg-cw-bg-soft text-cw-muted hover:text-cw-heading'
            }`}
          >
            {filter}
          </button>
        ))}
      </div>

      {filteredBookings.length === 0 ? (
        <EmptyState
          icon="📋"
          title="No home visits found"
          description="No bookings match this filter. Request a new visit to get started."
          action="Request New Visit"
          onAction={onNewRequest}
        />
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b) => {
            const isPaying = payingBookingId === b.id
            const isPaid = b.payment_status === 'paid'

            return (
              <div
                key={b.id}
                className="p-5 bg-white rounded-2xl border border-cw-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-cw-heading text-sm">
                      {b.service?.name || 'Home Visit Consultation'}
                    </span>
                    <StatusBadge status={b.status} />
                    {isPaid && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Escrow Paid ✓
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-cw-muted mt-1">
                    Scheduled for:{' '}
                    <span className="font-semibold text-cw-heading">
                      {b.scheduled_at
                        ? new Date(b.scheduled_at).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })
                        : 'N/A'}
                    </span>
                  </p>

                  <div className="mt-1.5 flex items-center gap-3 text-xs flex-wrap">
                    <span className="font-extrabold text-emerald-700 text-sm">
                      Total: ₦
                      {b.total_amount
                        ? Number(b.total_amount).toLocaleString()
                        : b.amount
                        ? Number(b.amount).toLocaleString()
                        : b.service?.base_price
                        ? Number(b.service.base_price).toLocaleString()
                        : '15,000'}
                    </span>
                  </div>

                  {b.professional && (
                    <p className="text-xs text-cw-primary font-medium mt-0.5">
                      Assigned: {b.professional.name} ({b.professional.profession || b.professional.specialization})
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {['pending', 'confirmed'].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => setTrackingBooking(b)}
                      className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold hover:bg-emerald-100"
                    >
                      📍 Track Live
                    </button>
                  )}

                  <button
                    onClick={() => setActiveChatBookingId(b.id)}
                    className="px-3 py-2 rounded-xl bg-slate-100 text-cw-heading text-xs font-bold hover:bg-cw-primary hover:text-white"
                  >
                    💬 Chat
                  </button>

                  {!isPaid && b.status !== 'cancelled' && (
                    <button
                      onClick={() => onPayEscrow(b.id)}
                      disabled={isPaying}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {isPaying ? 'Redirecting…' : 'Pay Escrow 🔒'}
                    </button>
                  )}

                  {['pending', 'confirmed'].includes(b.status) && (
                    <button
                      onClick={() => onCancelBooking(b.id)}
                      className="px-3 py-2 rounded-xl text-red-600 text-xs font-bold border border-red-200 hover:bg-red-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {trackingBooking && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setTrackingBooking(null)}
                className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-slate-800 shadow-md hover:bg-slate-100"
              >
                ✕ Close Map
              </button>
            </div>
            <LiveVisitTracker
              booking={trackingBooking}
              onOpenChat={(id) => {
                setTrackingBooking(null)
                setActiveChatBookingId(id)
              }}
              onPayEscrow={onPayEscrow}
              payingBookingId={payingBookingId}
            />
          </div>
        </div>
      )}

      {activeChatBookingId && (
        <ChatModal
          bookingId={activeChatBookingId}
          onClose={() => setActiveChatBookingId(null)}
        />
      )}
    </div>
  )
}