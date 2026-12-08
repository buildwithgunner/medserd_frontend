export default function ProfessionalCard({
  professional,
  status,
  onView,
  onApprove,
  onReject,
  onSuspend,
  onReactivate,
  onDelete,
  processingAction,
}) {
  const statusStyles = {
    suspended: 'bg-red-50 text-red-700 ring-red-100',
    approved: 'bg-emerald-50 text-emerald-800 ring-emerald-100',
    pending: 'bg-amber-50 text-amber-800 ring-amber-100',
  }

  const statusLabel = {
    suspended: 'Suspended',
    approved: 'Verified',
    pending: 'Pending',
  }

  return (
    <div className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:border-slate-200 hover:shadow-md sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 text-sm font-bold text-emerald-800">
              {(professional.name || '?').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-900">
                  {professional.name}{' '}
                  {professional.title ? (
                    <span className="font-medium text-slate-500">
                      ({professional.title})
                    </span>
                  ) : null}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${statusStyles[status]}`}
                >
                  {statusLabel[status]}
                </span>
              </div>
              <p className="text-sm font-semibold text-emerald-700">
                {professional.specialization || '—'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>📞 {professional.phone || 'No phone'}</span>
            <span>✉️ {professional.email || 'No email'}</span>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>
              License:{' '}
              <strong className="text-slate-700">
                {professional.license_number || 'N/A'}
              </strong>
            </span>
            <span>
              Exp:{' '}
              {professional.experience_years
                ? `${professional.experience_years} yrs`
                : 'N/A'}
            </span>
            <span>
              Rate:{' '}
              <strong className="text-slate-700">
                ₦{Number(professional.hourly_rate ?? 0).toLocaleString()}/hr
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onView(professional.id)}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
          >
            View
          </button>

          {status === 'pending' && (
            <>
              <button
                type="button"
                onClick={() => onApprove(professional.id)}
                disabled={processingAction}
                className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm shadow-emerald-200 transition hover:bg-emerald-700 disabled:opacity-60"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => onReject(professional)}
                disabled={processingAction}
                className="rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
              >
                Reject
              </button>
            </>
          )}

          {status === 'approved' && (
            <button
              type="button"
              onClick={() => onSuspend(professional.id)}
              disabled={processingAction}
              className="rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
            >
              Suspend
            </button>
          )}

          {status === 'suspended' && (
            <button
              type="button"
              onClick={() => onReactivate(professional.id)}
              disabled={processingAction}
              className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm shadow-emerald-200 transition hover:bg-emerald-700 disabled:opacity-60"
            >
              Reactivate
            </button>
          )}

          <button
            type="button"
            onClick={() => onDelete(professional)}
            disabled={processingAction}
            className="rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}