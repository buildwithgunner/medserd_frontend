import EmptyState from '../../../components/common/EmptyState.jsx'

export default function FindProfessionalsTab({
  filteredProfessionals,
  uniqueSpecs,
  profSearch,
  setProfSearch,
  profSpec,
  setProfSpec,
  onBook,
}) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
          Find Professionals
        </h1>
        <p className="text-sm text-cw-muted mt-1">
          Browse verified clinicians available for home visits in your area.
        </p>
      </header>

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Search by name or specialty…"
          value={profSearch}
          onChange={(e) => setProfSearch(e.target.value)}
          className="flex-1 px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
        />
        <select
          value={profSpec}
          onChange={(e) => setProfSpec(e.target.value)}
          className="px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
        >
          <option value="">All Specialties</option>
          {uniqueSpecs.map((spec) => (
            <option key={spec} value={spec}>
              {spec}
            </option>
          ))}
        </select>
      </div>

      {/* Results */}
      {filteredProfessionals.length === 0 ? (
        <EmptyState
          icon="🔍"
          title="No professionals found"
          description="Try adjusting your search or specialty filter."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProfessionals.map((p) => (
            <div
              key={p.id}
              className="p-5 rounded-2xl bg-white border border-cw-border shadow-xs hover:shadow-md transition flex flex-col"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-cw-heading text-base">{p.name}</h3>
                  <p className="text-xs font-semibold text-cw-primary mt-0.5">
                    {p.specialization}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0">
                  ✓ Verified
                </span>
              </div>

              <p className="text-xs text-cw-muted mt-3 line-clamp-2 flex-1">
                {p.bio || 'Verified CareWell clinician available for home visits.'}
              </p>

              <div className="mt-4 pt-3 border-t border-cw-border flex items-center justify-between">
                <div className="text-sm font-bold text-cw-heading">
                  {p.hourly_rate
                    ? `₦${Number(p.hourly_rate).toLocaleString()}/hr`
                    : 'Rate on request'}
                </div>
                <button
                  onClick={() => onBook(p.id)}
                  className="px-4 py-1.5 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover transition shadow-sm"
                >
                  Book Visit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}