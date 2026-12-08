export default function ServicesTab({
  services,
  serviceAreas,
  onEditService,
}) {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
          Catalog
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Services & Coverage Zones
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Manage service pricing and geographic coverage areas.
        </p>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-bold text-slate-700">Services</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:border-emerald-100 hover:shadow-md"
            >
              <div>
                <h3 className="font-bold text-slate-900">{s.name}</h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {s.description}
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-lg font-extrabold text-emerald-700">
                    ₦{Number(s.base_price ?? 0).toLocaleString()}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    ⏱️ {s.duration_minutes ?? 60} mins
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onEditService(s)}
                className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-600 hover:text-white"
              >
                ✏️ Edit Pricing
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-bold text-slate-700">Coverage Zones</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {serviceAreas.map((a) => (
            <div
              key={a.id}
              className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-slate-200 hover:shadow-md"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-sm">
                  📍
                </span>
                <div>
                  <span className="font-bold text-slate-900">{a.name}</span>
                  {a.city && (
                    <p className="text-xs text-slate-500">
                      {a.city}
                      {a.state ? `, ${a.state}` : ''}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}