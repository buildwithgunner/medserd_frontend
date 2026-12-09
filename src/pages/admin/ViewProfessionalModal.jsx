import { useState } from 'react'

const DEFAULT_API_BASE =
  import.meta.env.VITE_API_URL || 'https://api.medserd.com/api/v1'

export default function ViewProfessionalModal({
  professional,
  loading,
  onClose,
  onDelete,
  processingAction,
  secondaryButton,
  apiBase = DEFAULT_API_BASE,
  token,
}) {
  const [openingKyc, setOpeningKyc] = useState(false)
  const [kycError, setKycError] = useState('')

  if (!professional && !loading) return null

  const authToken =
    token ||
    localStorage.getItem('token') ||
    localStorage.getItem('auth_token') ||
    ''

  const handleViewKyc = async () => {
    if (!professional?.id) return
    setKycError('')
    setOpeningKyc(true)

    try {
      const res = await fetch(
        `${apiBase}/admin/professionals/${professional.id}/kyc`,
        {
          method: 'GET',
          headers: {
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
        }
      )

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        setKycError(errData?.message || 'Unable to load KYC document.')
        return
      }

      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      window.open(objectUrl, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
    } catch {
      setKycError('Network error while loading KYC document.')
    } finally {
      setOpeningKyc(false)
    }
  }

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
              <p>
                <strong>KYC Status:</strong>{' '}
                <span className="capitalize">
                  {professional.kyc_status ||
                    (professional.kyc_document_path ? 'pending' : 'unsubmitted')}
                </span>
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

              <div className="pt-2">
                <button
                  type="button"
                  disabled={openingKyc || !professional.kyc_document_path}
                  onClick={handleViewKyc}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {openingKyc
                    ? 'Opening KYC Document…'
                    : professional.kyc_document_path
                      ? 'View KYC Document'
                      : 'No KYC Document Uploaded'}
                </button>
                {kycError && (
                  <p className="text-xs text-red-600 mt-1">{kycError}</p>
                )}
              </div>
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