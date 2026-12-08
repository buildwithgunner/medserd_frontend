import { useState, useEffect, useRef } from "react";
import { api } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";

export default function ChatModal({ bookingId, onClose }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  // Fetch messages on mount & set interval polling (or real-time check)
  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 5000); // Poll every 5s for new messages
    return () => clearInterval(interval);
  }, [bookingId]);

  const fetchMessages = async () => {
    try {
      const res = await api.get(`/bookings/${bookingId}/messages`);
      setMessages(res.data.data);
      scrollToBottom();
    } catch (err) {
      console.error("Failed to load messages", err);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || loading) return;

    setLoading(true);
    try {
      const res = await api.post(`/bookings/${bookingId}/messages`, {
        body: newMessage,
      });
      setMessages((prev) => [...prev, res.data.data]);
      setNewMessage("");
      scrollToBottom();
    } catch (err) {
      alert("Failed to send message. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-end z-50">
      <div className="bg-white w-full max-w-lg h-full flex flex-col shadow-2xl border-l border-cw-border">
        
        {/* Chat Header */}
        <div className="p-4 border-b border-cw-border flex items-center justify-between bg-cw-bg-soft">
          <div>
            <h3 className="font-extrabold text-cw-heading text-sm">Secure Visit Consultation Chat</h3>
            <p className="text-[11px] text-cw-muted">Protected by CareWell ChatShield 🛡️</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-cw-muted hover:bg-slate-200 text-xs font-bold transition"
          >
            ✕ Close
          </button>
        </div>

        {/* Safety Warning Banner */}
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-[11px] text-amber-800 flex items-center gap-2">
          <span>⚠️</span>
          <span>Never share phone numbers or make off-platform payments. Your escrow is protected only within CareWell.</span>
        </div>

        {/* Messages List Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
          {messages.length === 0 ? (
            <div className="text-center py-12 text-cw-muted text-xs">
              No messages yet. Send a message to start coordinating your visit!
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.sender_id === user?.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                >
                  <span className="text-[10px] text-cw-muted mb-0.5 px-1">
                    {m.sender?.name || "User"} • {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <div
                    className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-xs shadow-xs ${
                      isMe
                        ? "bg-cw-primary text-white rounded-br-none"
                        : "bg-white text-cw-heading border border-cw-border rounded-bl-none"
                    }`}
                  >
                    {m.body}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input Form */}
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
            className="px-5 py-2.5 rounded-xl bg-cw-primary text-white font-bold text-xs hover:bg-cw-primary-hover transition shadow-xs"
          >
            {loading ? "Sending..." : "Send"}
          </button>
        </form>

      </div>
    </div>
  );
}