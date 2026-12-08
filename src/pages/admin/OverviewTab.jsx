export default function OverviewTab({
  bookings = [],
  professionals = [],
  pendingApprovals = [],
  patients = [],
  services = [],
  serviceAreas = [],
  setTab,
}) {
  const safeBookings = Array.isArray(bookings) ? bookings : []
  const safeProfessionals = Array.isArray(professionals) ? professionals : []
  const safePending = Array.isArray(pendingApprovals) ? pendingApprovals : []
  const safePatients = Array.isArray(patients) ? patients : []
  const safeServices = Array.isArray(services) ? services : []
  const safeAreas = Array.isArray(serviceAreas) ? serviceAreas : []

  const activeBookings = safeBookings.filter((b) =>
    ['pending', 'confirmed', 'in_progress', 'scheduled'].includes(
      (b?.status || '').toLowerCase()
    )
  )

  const recentBookings = safeBookings.slice(0, 5)

  const stats = [
    {
      label: 'Total Home Visits',
      value: safeBookings.length,
      sub: `${activeBookings.length} active or upcoming`,
      icon: '📋',
      targetTab: 'bookings',
    },
    {
      label: 'Clinicians',
      value: safeProfessionals.length,
      sub:
        safePending.length > 0
          ? `${safePending.length} awaiting approval`
          : 'All approvals up to date',
      icon: '🩺',
      targetTab: 'professionals',
      highlight: safePending.length > 0,
    },
    {
      label: 'Registered Patients',
      value: safePatients.length,
      sub: 'Directory records',
      icon: '👥',
      targetTab: 'patients',
    },
    {
      label: 'Services & Zones',
      value: `${safeServices.length} / ${safeAreas.length}`,
      sub: `${safeServices.length} services · ${safeAreas.length} zones`,
      icon: '🏥',
      targetTab: 'services',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Admin Overview
          </h1>
          <p className="text-sm text-slate-500">
            CareWell operations snapshot across visits, clinicians, and service zones.
          </p>
        </div>

        {safePending.length > 0 && setTab && (
          <button
            type="button"
            onClick={() => setTab('professionals')}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 sm:self-auto"
          >
            <span>🩺 Review {safePending.length} Pending Clinician{safePending.length > 1 ? 's' : ''}</span>
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => setTab && setTab(card.targetTab)}
            className={`group rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              card.highlight
                ? 'border-amber-200 ring-1 ring-amber-100'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-base">
                {card.icon}
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {card.value}
            </div>
            <div
              className={`mt-1 text-xs font-medium ${
                card.highlight ? 'text-amber-700' : 'text-slate-500'
              }`}
            >
              {card.sub}
            </div>
          </button>
        ))}
      </div>

      {/* Lower Two-Column Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Home Visits */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Home Visits</h2>
            {setTab && (
              <button
                type="button"
                onClick={() => setTab('bookings')}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                View all →
              </button>
            )}
          </div>

          {recentBookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-400">
              No home visits recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="pb-2.5 pr-4">Patient</th>
                    <th className="pb-2.5 pr-4">Service</th>
                    <th className="pb-2.5 pr-4">Date</th>
                    <th className="pb-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentBookings.map((booking, idx) => (
                    <tr key={booking?.id || booking?._id || idx} className="text-slate-700">
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {booking?.patientName ||
                          booking?.patient?.name ||
                          'Patient'}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">
                        {booking?.serviceName ||
                          booking?.service?.name ||
                          booking?.service ||
                          'Home Visit'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {booking?.date || booking?.scheduledDate || '—'}
                      </td>
                      <td className="py-3 text-right">
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-emerald-700">
                          {booking?.status || 'pending'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pending Clinician Approvals */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Pending Approvals</h2>
            {setTab && (
              <button
                type="button"
                onClick={() => setTab('professionals')}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                Manage →
              </button>
            )}
          </div>

          {safePending.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-400">
              No clinicians waiting for approval.
            </div>
          ) : (
            <ul className="space-y-3">
              {safePending.slice(0, 5).map((pro, idx) => (
                <li
                  key={pro?.id || pro?._id || idx}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {pro?.name || pro?.fullName || 'Clinician'}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {pro?.specialty || pro?.role || 'Healthcare Provider'}
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    Pending
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}