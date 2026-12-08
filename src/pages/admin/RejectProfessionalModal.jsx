export default function RejectProfessionalModal({
  professional,
  rejectionReason,
  setRejectionReason,
  onSubmit,
  onClose,
  processingAction,
  secondaryButton,
}) {
  if (!professional) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-slate-900">
          Reject Clinician: {professional.name}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Please specify the reason for rejecting this verification request.
        </p>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700">
              Rejection Reason *
            </label>
            <textarea
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
              rows={3}
              required
              placeholder="e.g. License expired, missing documentation…"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className={secondaryButton} onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={processingAction}
              className="rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              {processingAction ? 'Rejecting…' : 'Confirm Rejection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}