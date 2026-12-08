import EmptyState from '../../components/common/EmptyState.jsx'

export default function PatientsTab({ patients }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
          Directory
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Patients Directory
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Registered patients on the CareWell platform.
        </p>
      </div>

      {patients.length === 0 ? (
        <EmptyState
          icon="👥"
          title="No patients"
          description="None registered yet."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {patients.map((pt) => (
            <div
              key={pt.id}
              className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-200 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 text-sm font-bold text-emerald-800">
                  {(pt.name || '?').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-bold text-slate-900">{pt.name}</h3>
                  <p className="truncate text-xs text-slate-500">{pt.email}</p>
                </div>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-600">
                <span>📞</span>
                <span>{pt.phone || '—'}</span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}