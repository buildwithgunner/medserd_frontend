import StatusBadge from '../../../components/common/StatusBadge.jsx'
import EmptyState from '../../../components/common/EmptyState.jsx'

const formatDate = (date, opts = { dateStyle: 'medium', timeStyle: 'short' }) =>
  date ? new Date(date).toLocaleString('en-US', opts) : '—'

export default function DashboardTab({
  user,
  dashboard,
  bookings,
  consultations,
  notifications,
  unreadCount,
  upcomingBookings,
  onTabChange,
  onCancelBooking,
  onMarkRead,
  onPayEscrow,
  payingBookingId = null,
}) {
  const stats = [
    {
      icon: '📅',
      label: 'Total Bookings',
      val: dashboard?.stats?.total_bookings ?? bookings.length,
      badge: 'All-Time',
      color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      icon: '⏳',
      label: 'Pending Visits',
      val:
        dashboard?.stats?.pending_bookings ??
        bookings.filter((b) => b.status === 'pending').length,
      badge: 'Pending',
      color: 'bg-amber-50 text-amber-800 border-amber-200',
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      icon: '✅',
      label: 'Completed Visits',
      val:
        dashboard?.stats?.completed_visits ??
        bookings.filter((b) => b.status === 'completed').length,
      badge: 'Completed',
      color: 'bg-teal-50 text-teal-800 border-teal-200',
      iconBg: 'bg-teal-50 text-teal-700',
    },
    {
      icon: '📄',
      label: 'Clinical Records',
      val: consultations.length,
      badge: 'Documented',
      color: 'bg-sky-50 text-sky-800 border-sky-200',
      iconBg: 'bg-sky-50 text-sky-700',
    },
  ]

  return (
    <div className="space-y-8">
      {/* Welcome header */}
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
          Welcome back, {user?.name?.split(' ')[0] || 'there'}! 👋
        </h1>
        <p className="text-sm text-cw-muted mt-1">
          Manage your upcoming home visits, clinical records, and notifications.
        </p>
      </header>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition"
          >
            <div className="flex items-center justify-between mb-3">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl font-bold ${stat.iconBg}`}
              >
                {stat.icon}
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${stat.color}`}
              >
                {stat.badge}
              </span>
            </div>
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {stat.val}
            </div>
            <div className="text-xs text-slate-500 font-semibold mt-1 uppercase tracking-wider">
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Emergency notice */}
      <div
        role="alert"
        className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 leading-relaxed flex items-start gap-3"
      >
        <span className="text-xl shrink-0" aria-hidden="true">
          🚨
        </span>
        <div>
          <strong>Medical Emergency Notice:</strong> If you or a family member are
          experiencing chest pain, difficulty breathing, or severe trauma, contact
          emergency services (911 / 112) immediately. Medserd provides scheduled
          and urgent home visits, not emergency rescue.
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => onTabChange('book')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 transition hover:-translate-y-0.5"
        >
          📅 Request a Home Visit
        </button>
        <button
          onClick={() => onTabChange('find')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition"
        >
          🔍 Find Professionals
        </button>
        <button
          onClick={() => onTabChange('records')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition"
        >
          📄 View Medical Records
        </button>
      </div>

      {/* Upcoming Appointments */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-cw-heading">Upcoming Appointments</h2>
          {upcomingBookings.length > 0 && (
            <button
              onClick={() => onTabChange('bookings')}
              className="text-xs font-bold text-cw-primary hover:underline"
            >
              View All →
            </button>
          )}
        </div>

        {upcomingBookings.length === 0 ? (
          <EmptyState
            icon="📅"
            title="No upcoming home visits scheduled"
            description="You do not have any pending or confirmed appointments at this moment."
            action="Book a home visit now"
            onAction={() => onTabChange('book')}
          />
        ) : (
          <div className="space-y-3">
            {upcomingBookings.slice(0, 3).map((b) => {
              const isPaying = payingBookingId === b.id
              const isPaid = b.payment_status === 'paid'
              const displayAmount =
                b.amount || b.total_amount || b.service?.base_price || 15000

              return (
                <div
                  key={b.id}
                  className="p-5 rounded-2xl bg-white border border-cw-border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  {/* Info */}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-cw-heading">
                        {b.professional?.name || 'Assigned Clinician'}
                      </h3>
                      <span className="text-xs text-cw-primary font-semibold">
                        {b.professional?.specialization || b.service?.name}
                      </span>
                    </div>
                    <p className="text-xs text-cw-muted">📅 {formatDate(b.scheduled_at)}</p>
                    <p className="text-xs text-cw-muted">📍 {b.address}</p>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 shrink-0">
                    <StatusBadge status={b.status} />

                    {isPaid ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Escrow Paid ✓
                      </span>
                    ) : (
                      b.status !== 'cancelled' && (
                        <button
                          onClick={() => onPayEscrow(b.id)}
                          disabled={isPaying}
                          className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition shadow-sm whitespace-nowrap"
                        >
                          {isPaying
                            ? 'Redirecting…'
                            : `Pay ₦${Number(displayAmount).toLocaleString()} to Secure Escrow 🔒`}
                        </button>
                      )
                    )}

                    {['pending', 'confirmed'].includes(b.status) && (
                      <button
                        onClick={() => onCancelBooking(b.id)}
                        className="px-3 py-1.5 rounded-full text-xs font-semibold text-red-600 border border-red-200 hover:bg-red-50 transition"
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
      </section>

      {/* Unread notifications widget */}
      {unreadCount > 0 && (
        <div className="p-5 rounded-2xl bg-white border border-cw-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-cw-heading">
              Unread Notifications ({unreadCount})
            </h3>
            <button
              onClick={() => onTabChange('notifications')}
              className="text-xs font-bold text-cw-primary hover:underline"
            >
              View All →
            </button>
          </div>

          <div className="space-y-2">
            {notifications
              .filter((n) => !n.is_read)
              .slice(0, 3)
              .map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-cw-bg-page border border-cw-border text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-cw-heading">{n.title}: </span>
                    <span className="text-cw-muted">{n.body}</span>
                  </div>
                  <button
                    onClick={() => onMarkRead(n.id)}
                    className="text-[11px] font-bold text-cw-primary shrink-0 hover:underline"
                  >
                    Mark Read
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}