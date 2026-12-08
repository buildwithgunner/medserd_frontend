import EmptyState from '../../../components/common/EmptyState.jsx'

const formatDate = (date, opts = { dateStyle: 'medium' }) =>
  date ? new Date(date).toLocaleString('en-US', opts) : '—'

export default function RecordsTab({ consultations }) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
          Medical Records
        </h1>
        <p className="text-sm text-cw-muted mt-1">
          Clinical notes and consultation history from your home visits.
        </p>
      </header>

      {consultations.length === 0 ? (
        <EmptyState
          icon="📄"
          title="No clinical records yet"
          description="Records will appear here after your clinician documents a completed visit."
        />
      ) : (
        <div className="space-y-4">
          {consultations.map((c) => (
            <div
              key={c.id}
              className="p-5 rounded-2xl bg-white border border-cw-border shadow-xs"
            >
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cw-border pb-3">
                <div>
                  <h3 className="font-bold text-cw-heading">
                    Consultation #{c.id}
                    {c.booking_id && (
                      <span className="text-cw-muted font-medium">
                        {' '}
                        — Booking #{c.booking_id}
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-cw-muted mt-1">
                    {c.patient?.name || 'Patient'} • {formatDate(c.created_at)}
                  </p>
                </div>
              </div>

              {/* Content */}
              <div className="mt-4 space-y-3 text-sm text-slate-700">
                {c.diagnosis && (
                  <div>
                    <span className="font-semibold text-cw-heading">Diagnosis:</span>
                    <p className="mt-0.5">{c.diagnosis}</p>
                  </div>
                )}

                {c.notes && (
                  <div>
                    <span className="font-semibold text-cw-heading">Clinical Notes:</span>
                    <p className="mt-0.5 whitespace-pre-wrap">{c.notes}</p>
                  </div>
                )}

                {c.prescriptions && (
                  <div>
                    <span className="font-semibold text-cw-heading">Prescriptions:</span>
                    <p className="mt-0.5 whitespace-pre-wrap">{c.prescriptions}</p>
                  </div>
                )}

                {c.recommendations && (
                  <div>
                    <span className="font-semibold text-cw-heading">
                      Recommendations / Follow-up:
                    </span>
                    <p className="mt-0.5 whitespace-pre-wrap">{c.recommendations}</p>
                  </div>
                )}

                {/* Vitals if available */}
                {c.vitals && Object.keys(c.vitals).length > 0 && (
                  <div>
                    <span className="font-semibold text-cw-heading">Vitals:</span>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs">
                      {c.vitals.bp && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">
                          BP: {c.vitals.bp}
                        </span>
                      )}
                      {c.vitals.pulse && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">
                          Pulse: {c.vitals.pulse} bpm
                        </span>
                      )}
                      {c.vitals.temp && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">
                          Temp: {c.vitals.temp}°C
                        </span>
                      )}
                      {c.vitals.weight && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">
                          Weight: {c.vitals.weight} kg
                        </span>
                      )}
                      {c.vitals.spo2 && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">
                          SpO₂: {c.vitals.spo2}%
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}