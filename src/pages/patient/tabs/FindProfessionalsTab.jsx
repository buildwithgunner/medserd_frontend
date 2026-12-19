import { useMemo, useState } from 'react'
import { LocateFixed, MapPin, Clock, RotateCcw, Search } from 'lucide-react'
import EmptyState from '../../../components/common/EmptyState.jsx'
import { dedupeProfessionals, enrichProfessionalsWithProximity } from '../../../utils/location.js'
import { getProfessionSuggestions, formatProfessionalName } from '../../../utils/professions.js'

export default function FindProfessionalsTab({
  filteredProfessionals = [],
  uniqueSpecs = [],
  profSearch = '',
  setProfSearch = () => {},
  profSpec = '',
  setProfSpec = () => {},
  patientCoords = null,
  onSetPatientCoords = null,
  onBook = () => {},
}) {
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)

  const rankedProfessionals = useMemo(
    () =>
      enrichProfessionalsWithProximity(
        dedupeProfessionals(filteredProfessionals),
        patientCoords
      ),
    [filteredProfessionals, patientCoords]
  )

  const suggestions = useMemo(
    () => getProfessionSuggestions(profSearch),
    [profSearch]
  )

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported in this browser.')
      return
    }
    setLocating(true)
    setLocError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        if (onSetPatientCoords) {
          onSetPatientCoords({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          })
        }
      },
      () => {
        setLocating(false)
        setLocError('Could not access GPS. You can still browse all approved clinicians below.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const clearFilters = () => {
    setProfSearch('')
    setProfSpec('')
    setShowSuggestions(false)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
            Find Professionals
          </h1>
          <p className="text-sm text-cw-muted mt-1">
            Search by profession, symptom, or keyword — sorted nearest to you.
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-orange-200 bg-orange-50 px-4 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100 disabled:opacity-60"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          {locating
            ? 'Detecting location…'
            : patientCoords
            ? 'Refresh My Location'
            : 'Sort by Nearest to Me'}
        </button>
      </header>

      {locError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          {locError}
        </div>
      )}

      {/* Predictive Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search profession or symptom (e.g. midwife, physio, back pain, blood test)…"
            value={profSearch}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            onChange={(e) => {
              setProfSearch(e.target.value)
              setShowSuggestions(true)
            }}
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg">
              {suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setProfSearch(sug)
                    setShowSuggestions(false)
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  <span>{sug}</span>
                  <span className="text-[10px] text-slate-400">Select profession</span>
                </button>
              ))}
            </div>
          )}
        </div>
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
        {(profSearch || profSpec) && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-cw-border bg-white text-xs font-bold text-cw-muted hover:text-cw-heading hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Results */}
      {rankedProfessionals.length === 0 ? (
        <EmptyState
          icon="🔍"
          title="No professionals match your filter"
          description="Try clearing your search or specialty filter to view all available approved clinicians."
          action={profSearch || profSpec ? 'Reset Filters' : ''}
          onAction={profSearch || profSpec ? clearFilters : null}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rankedProfessionals.map((p) => {
            const areas = p.serviceAreas || p.service_areas || []
            return (
              <div
                key={p.id}
                className="p-5 rounded-2xl bg-white border border-cw-border shadow-xs hover:shadow-md transition flex flex-col"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-cw-heading text-base">{formatProfessionalName(p)}</h3>
                    <p className="text-xs font-semibold text-cw-primary mt-0.5">
                      {p.profession || p.specialization || 'Healthcare Clinician'}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0">
                    ✓ Verified
                  </span>
                </div>

                {/* Proximity & Area Badges */}
                {(p._distanceKm !== null || areas.length > 0) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    {p._distanceKm !== null && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                          p._isInArea
                            ? 'bg-orange-50 text-orange-700 border border-orange-200'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {p._distanceKm} km · ~{p._etaMin} min
                      </span>
                    )}
                    {areas[0]?.name && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        {areas[0].name}
                      </span>
                    )}
                  </div>
                )}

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
                    type="button"
                    onClick={() => onBook(p.id)}
                    className="px-4 py-1.5 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover transition shadow-sm"
                  >
                    Book Visit
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}