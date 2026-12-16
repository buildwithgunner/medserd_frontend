import { useState } from 'react'

const DEFAULT_API_BASE =
  import.meta.env.VITE_API_URL || 'https://api.medserd.com/api/v1'

export default function ViewProfessionalModal({
  professional,
  loading,
  onClose,
  onDelete,
  onKycUpdated,
  processingAction,
  secondaryButton,
  apiBase = DEFAULT_API_BASE,
  token,
}) {
  const [openingDoc, setOpeningDoc] = useState('')
  const [kycActionLoading, setKycActionLoading] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')
  const [showRejectBox, setShowRejectBox] = useState(false)
  const [kycError, setKycError] = useState('')
  const [kycSuccess, setKycSuccess] = useState('')

  if (!professional && !loading) return null

  const authToken =
    token ||
    localStorage.getItem('token') ||
    localStorage.getItem('auth_token') ||
    ''

  const hasDoc = (docType) => {
    if (docType === 'license') {
      return Boolean(
        professional.has_license_document || professional.license_document_path
      )
    }
    if (docType === 'id') {
      return Boolean(
        professional.has_government_id || professional.government_id_path
      )
    }
    if (docType === 'selfie') {
      return Boolean(professional.has_selfie || professional.selfie_path)
    }
    return false
  }

  const handleViewDoc = async (docType) => {
    if (!professional?.id) return
    setKycError('')
    setKycSuccess('')
    setOpeningDoc(docType)

    try {
      const res = await fetch(
        `${apiBase}/professionals/${professional.id}/kyc/${docType}`,
        {
          method: 'GET',
          headers: {
            Accept: '*/*',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
        }
      )

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        setKycError(errData?.message || `Unable to load ${docType} document.`)
        return
      }

      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      window.open(objectUrl, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
    } catch {
      setKycError(`Network error while loading ${docType} document.`)
    } finally {
      setOpeningDoc('')
    }
  }

  const handleApproveKyc = async () => {
    if (!professional?.id) return
    setKycError('')
    setKycSuccess('')
    setKycActionLoading(true)

    try {
      const res = await fetch(
        `${apiBase}/admin/professionals/${professional.id}/kyc/approve`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setKycError(data?.message || 'Failed to approve KYC.')
        return
      }

      setKycSuccess('KYC accredited and approved.')
      setShowRejectBox(false)
      setRejectionReason('')
      if (onKycUpdated) await onKycUpdated()
    } catch {
      setKycError('Network error while approving KYC.')
    } finally {
      setKycActionLoading(false)
    }
  }

  const handleRejectKyc = async (e) => {
    e.preventDefault()
    if (!professional?.id) return
    if (!rejectionReason.trim()) {
      setKycError('Please provide a reason for rejecting KYC.')
      return
    }

    setKycError('')
    setKycSuccess('')
    setKycActionLoading(true)

    try {
      const res = await fetch(
        `${apiBase}/admin/professionals/${professional.id}/kyc/reject`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({ reason: rejectionReason.trim() }),
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setKycError(data?.message || 'Failed to reject KYC.')
        return
      }

      setKycSuccess('KYC rejected with feedback.')
      setShowRejectBox(false)
      setRejectionReason('')
      if (onKycUpdated) await onKycUpdated()
    } catch {
      setKycError('Network error while rejecting KYC.')
    } finally {
      setKycActionLoading(false)
    }
  }

  const kycStatus =
    professional?.verification_status || professional?.kyc_status || 'incomplete'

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
                <strong>License:</strong> {professional.license_number || '—'}{' '}
                {professional.issuing_body ? `(${professional.issuing_body})` : ''}
              </p>
              <p>
                <strong>License Expiry:</strong>{' '}
                {professional.license_expiry_date || '—'}
              </p>
              <p>
                <strong>Government ID:</strong>{' '}
                {professional.government_id_type
                  ? `${String(professional.government_id_type).toUpperCase()} — ${
                      professional.government_id_number || '—'
                    }`
                  : '—'}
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
                <span className="font-semibold capitalize">
                  {String(kycStatus).replace('_', ' ')}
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

              {/* KYC Documents & Quick Review Controls */}
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  KYC Documents &amp; Accreditation
                </p>

                <div className="flex flex-wrap gap-2">
                  {[
                    ['license', 'License'],
                    ['id', 'Gov ID'],
                    ['selfie', 'Selfie'],
                  ].map(([type, label]) => {
                    const available = hasDoc(type)
                    const isOpening = openingDoc === type
                    return (
                      <button
                        key={type}
                        type="button"
                        disabled={isOpening || !available}
                        onClick={() => handleViewDoc(type)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isOpening
                          ? `Opening ${label}…`
                          : available
                            ? `View ${label}`
                            : `No ${label}`}
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={kycActionLoading || processingAction}
                    onClick={handleApproveKyc}
                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {kycActionLoading ? 'Saving…' : 'Approve KYC'}
                  </button>
                  <button
                    type="button"
                    disabled={kycActionLoading || processingAction}
                    onClick={() => setShowRejectBox((prev) => !prev)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    Reject KYC
                  </button>
                </div>

                {showRejectBox && (
                  <form onSubmit={handleRejectKyc} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Reason for rejection..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-rose-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={kycActionLoading}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      Confirm Reject
                    </button>
                  </form>
                )}

                {kycError && (
                  <p className="text-xs text-red-600">{kycError}</p>
                )}
                {kycSuccess && (
                  <p className="text-xs font-medium text-emerald-700">
                    {kycSuccess}
                  </p>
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