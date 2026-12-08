import EmptyState from '../../../components/common/EmptyState.jsx'

const formatDate = (date) =>
  date
    ? new Date(date).toLocaleString('en-US', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : '—'

export default function NotificationsTab({
  notifications,
  onMarkAllRead,
  onMarkSingleRead,
}) {
  const unreadCount = notifications.filter((n) => !n.is_read).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <header>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
            Notifications
          </h1>
          <p className="text-sm text-cw-muted mt-1">
            Stay updated on booking status, payments, and clinical messages.
          </p>
        </header>

        {unreadCount > 0 && (
          <button
            onClick={onMarkAllRead}
            className="px-4 py-2 rounded-full text-xs font-bold border border-cw-border bg-white text-cw-heading hover:bg-cw-bg-soft transition"
          >
            Mark all as read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon="🔔"
          title="No notifications"
          description="You're all caught up! New alerts and messages will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-2xl border transition ${
                n.is_read
                  ? 'bg-white border-cw-border'
                  : 'bg-emerald-50/60 border-emerald-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-bold text-cw-heading text-sm">{n.title}</h4>
                  <p className="text-xs text-cw-muted mt-1 leading-relaxed">
                    {n.body}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-[10px] text-cw-muted whitespace-nowrap">
                    {formatDate(n.created_at)}
                  </span>
                  {!n.is_read && (
                    <button
                      onClick={() => onMarkSingleRead(n.id)}
                      className="text-[11px] font-bold text-cw-primary hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}