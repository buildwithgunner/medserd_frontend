import EmptyState from '../../components/common/EmptyState.jsx'
import ProfessionalCard from './ProfessionalCard.jsx'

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
  processingAction,
  cardClass,
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Healthcare Clinicians Directory & Verification
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          View full profiles, approve licenses, suspend, or delete clinicians.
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

      {filteredProfessionals.length === 0 ? (
        <EmptyState
          icon="🩺"
          title="No clinicians in this filter"
          description="No healthcare professionals match the selected criteria."
        />
      ) : (
        <div className="space-y-3">
          {filteredProfessionals.map((p) => (
            <ProfessionalCard
              key={p.id}
              professional={p}
              status={getStatus(p)}
              onView={onView}
              onApprove={onApprove}
              onReject={onReject}
              onSuspend={onSuspend}
              onReactivate={onReactivate}
              onDelete={onDelete}
              processingAction={processingAction}
              cardClass={cardClass}
            />
          ))}
        </div>
      )}
    </div>
  )
}