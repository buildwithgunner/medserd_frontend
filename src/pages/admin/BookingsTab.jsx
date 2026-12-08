import StatusBadge from '../../components/common/StatusBadge.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'

export default function BookingsTab({ bookings }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
          Activity
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Home Visit Master Log
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          All scheduled and completed home-care visits.
        </p>
      </div>

      {bookings.length === 0 ? (
        <EmptyState icon="📋" title="No bookings" description="No visits yet." />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:border-slate-200 hover:shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sm font-bold text-sky-700">
                    #{b.id}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        Booking #{b.id}
                      </span>
                      <StatusBadge status={b.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {b.patient_name}{' '}
                      <span className="text-slate-400">→</span>{' '}
                      {b.professional?.name || 'Unassigned'}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  {b.scheduled_at
                    ? new Date(b.scheduled_at).toLocaleString()
                    : '—'}
                </p>
              </div>
              {b.address && (
                <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-500">
                  <span>📍</span>
                  <span>{b.address}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}