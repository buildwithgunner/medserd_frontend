export default function ViewProfessionalModal({
  professional,
  loading,
  onClose,
  onDelete,
  processingAction,
  secondaryButton,
}) {
  if (!professional && !loading) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        {loading ? (
          <p className="text-sm text-slate-500">Loading profile…</p>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {professional.name}{' '}
                  {professional.title ? `(${professional.title})` : ''}
                </h3>
                <p className="text-sm font-semibold text-emerald-700">
                  {professional.specialization || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-700">
              <p>
                <strong>Email:</strong> {professional.email || '—'}
              </p>
              <p>
                <strong>Phone:</strong> {professional.phone || '—'}
              </p>
              <p>
                <strong>License:</strong> {professional.license_number || '—'}
              </p>
              <p>
                <strong>Profession:</strong> {professional.profession || '—'}
              </p>
              <p>
                <strong>Experience:</strong>{' '}
                {professional.experience_years ?? '—'} years
              </p>
              <p>
                <strong>Rate:</strong> ₦
                {Number(professional.hourly_rate ?? 0).toLocaleString()}/hr
              </p>
              <p>
                <strong>Status:</strong>{' '}
                {professional.is_approved ? 'Approved' : 'Pending'} ·{' '}
                {professional.is_available
                  ? 'Available'
                  : 'Unavailable / Suspended'}
              </p>
              {professional.rejection_reason && (
                <p className="text-red-600">
                  <strong>Rejection:</strong> {professional.rejection_reason}
                </p>
              )}
              {professional.bio && (
                <p className="mt-2 text-slate-600">
                  <strong>Bio:</strong> {professional.bio}
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={onClose} className={secondaryButton}>
                Close
              </button>
              <button
                type="button"
                disabled={processingAction}
                onClick={() => onDelete(professional)}
                className="rounded-full border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                Delete profile
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}