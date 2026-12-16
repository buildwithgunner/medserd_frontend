import { useState } from 'react'
import EmptyState from '../../components/common/EmptyState.jsx'
import ProfessionalCard from './ProfessionalCard.jsx'

const DEFAULT_API_BASE =
  import.meta.env.VITE_API_URL || 'https://api.medserd.com/api/v1'

export default function ProfessionalsTab({
  filteredProfessionals,
  pendingApprovals,
  profFilter,
  setProfFilter,
  getStatus,
  onView,
  onApprove,
  onReject,
  onSuspend,
  onReactivate,
  onDelete,
  onKycUpdated,
  processingAction,
  cardClass,
  apiBase = DEFAULT_API_BASE,
  token,
}) {
  const [busyId, setBusyId] = useState(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [statusError, setStatusError] = useState('')

  const authToken =
    token ||
    localStorage.getItem('token') ||
    localStorage.getItem('auth_token') ||
    ''

  const handleQuickKycApprove = async (prof) => {
    setBusyId(prof.id)
    setStatusMsg('')
    setStatusError('')
    try {
      const res = await fetch(
        `${apiBase}/admin/professionals/${prof.id}/kyc/approve`,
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
        setStatusError(data?.message || `Could not approve KYC for ${prof.name}.`)
        return
      }
      setStatusMsg(`Approved KYC for ${prof.name}.`)
      if (onKycUpdated) await onKycUpdated()
    } catch {
      setStatusError('Network error while approving KYC.')
    } finally {
      setBusyId(null)
    }
  }

  const handleQuickKycReject = async (prof) => {
    const reason = window.prompt(
      `Enter rejection reason for ${prof.name}'s KYC submission:`
    )
    if (!reason || !reason.trim()) return

    setBusyId(prof.id)
    setStatusMsg('')
    setStatusError('')
    try {
      const res = await fetch(
        `${apiBase}/admin/professionals/${prof.id}/kyc/reject`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({ reason: reason.trim() }),
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatusError(data?.message || `Could not reject KYC for ${prof.name}.`)
        return
      }
      setStatusMsg(`Rejected KYC for ${prof.name}.`)
      if (onKycUpdated) await onKycUpdated()
    } catch {
      setStatusError('Network error while rejecting KYC.')
    } finally {
      setBusyId(null)
    }
  }

  const handleQuickViewDoc = async (prof, docType) => {
    setBusyId(prof.id)
    setStatusMsg('')
    setStatusError('')
    try {
      const res = await fetch(
        `${apiBase}/professionals/${prof.id}/kyc/${docType}`,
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
        setStatusError(errData?.message || `Could not open ${docType} document.`)
        return
      }
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      window.open(objectUrl, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
    } catch {
      setStatusError(`Network error while opening ${docType} document.`)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Healthcare Clinicians Directory & Verification
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          View full profiles, approve licenses, inspect KYC documents, suspend, or delete clinicians.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['all', 'All Clinicians'],
          ['pending', `Pending Approval (${pendingApprovals.length})`],
          ['approved', 'Verified Active'],
          ['suspended', 'Suspended'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setProfFilter(key)}
            className={`rounded-full px-4 py-2 text-xs font-bold ${
              profFilter === key
                ? 'bg-emerald-600 text-white shadow'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {statusError}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {filteredProfessionals.length === 0 ? (
        <EmptyState
          icon="🩺"
          title="No clinicians in this filter"
          description="No healthcare professionals match the selected criteria."
        />
      ) : (
        <div className="space-y-3">
          {filteredProfessionals.map((p) => (
            <div key={p.id} className="space-y-2">
              <ProfessionalCard
                professional={p}
                status={getStatus(p)}
                onView={onView}
                onApprove={onApprove}
                onReject={onReject}
                onSuspend={onSuspend}
                onReactivate={onReactivate}
                onDelete={onDelete}
                processingAction={processingAction || busyId === p.id}
                cardClass={cardClass}
              />

              {(p.verification_status === 'pending_review' ||
                p.has_license_document ||
                p.has_government_id ||
                p.has_selfie) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-600">
                      KYC ({p.verification_status || 'pending_review'}):
                    </span>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleQuickViewDoc(p, 'license')}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      License
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleQuickViewDoc(p, 'id')}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      ID
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleQuickViewDoc(p, 'selfie')}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      Selfie
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleQuickKycApprove(p)}
                      className="rounded-md bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Approve KYC
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleQuickKycReject(p)}
                      className="rounded-md bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      Reject KYC
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}