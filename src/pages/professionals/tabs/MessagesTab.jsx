import { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../../../services/api.js'
import { useAuth } from '../../../context/AuthContext.jsx'
import EmptyState from '../../../components/common/EmptyState.jsx'

function ChatModal({ bookingId, onClose }) {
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
        setFetchError('Too many requests — slowing down…')
      } else {
        setFetchError(err.message || 'Could not load messages')
      }
    }
  }, [bookingId])

  useEffect(() => {
    isMounted.current = true
    const run = () => {
      if (document.visibilityState === 'visible') fetchMessages()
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

  const handleSend = async (e) => {
    e.preventDefault()
    if (!newMessage.trim() || loading) return
    setLoading(true)
    try {
      const res = await api.messages.send(bookingId, { body: newMessage.trim() })
      const msg = res?.data?.data || res?.data || res
      setMessages((prev) => [...prev, msg])
      setNewMessage('')
      scrollToBottom()
    } catch (err) {
      alert(err.message || 'Failed to send message')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 p-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Visit chat</h3>
            <p className="text-[11px] text-slate-500">Booking #{bookingId}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200"
          >
            ✕ Close
          </button>
        </div>

        {fetchError && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-[11px] text-red-700">
            {fetchError}
          </div>
        )}

        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
          {messages.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No messages yet. Say hello to coordinate the visit.
            </p>
          ) : (
            messages.map((m) => {
              const isMe = m.sender_id === user?.id
              return (
                <div
                  key={m.id || `${m.created_at}-${m.body}`}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <span className="mb-0.5 px-1 text-[10px] text-slate-500">
                    {m.sender?.name || (isMe ? 'You' : 'Patient')} ·{' '}
                    {m.created_at
                      ? new Date(m.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </span>
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-xs shadow-sm ${
                      isMe
                        ? 'rounded-br-none bg-emerald-600 text-white'
                        : 'rounded-bl-none border border-slate-200 bg-white text-slate-800'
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

        <form onSubmit={handleSend} className="flex gap-2 border-t border-slate-200 bg-white p-3">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message…"
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-xs outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? '…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function MessagesTab({
  conversations = [],
  otherParty = 'patient',
}) {
  const [activeBookingId, setActiveBookingId] = useState(null)

  const nameFor = (b) => {
    if (otherParty === 'patient') {
      return b.patient_name || b.patient?.name || 'Patient'
    }
    return b.professional?.name || 'Clinician'
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Messages
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Chat with patients about their home visits. Open a conversation below.
        </p>
      </div>

      {conversations.length === 0 ? (
        <EmptyState
          icon="💬"
          title="No conversations yet"
          description="When you have active bookings, they will show up here so you can message the patient."
        />
      ) : (
        <div className="space-y-3">
          {conversations.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setActiveBookingId(b.id)}
              className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50/40"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{nameFor(b)}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                    {b.status}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {b.service?.name || 'Home visit'} · Booking #{b.id}
                  {b.scheduled_at
                    ? ` · ${new Date(b.scheduled_at).toLocaleDateString()}`
                    : ''}
                </p>
              </div>
              <span className="shrink-0 text-xs font-bold text-emerald-700">Chat →</span>
            </button>
          ))}
        </div>
      )}

      {activeBookingId && (
        <ChatModal
          bookingId={activeBookingId}
          onClose={() => setActiveBookingId(null)}
        />
      )}
    </div>
  )
}