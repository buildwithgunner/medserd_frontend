import { useMemo, useState } from 'react'
import { LocateFixed, MapPin, Clock, RotateCcw, Search, X } from 'lucide-react'
import EmptyState from '../../../components/common/EmptyState.jsx'
import { useAutoGeolocation } from '../../../hooks/useAutoGeolocation.js'
import { dedupeProfessionals, enrichProfessionalsWithProximity, MAX_LOCAL_DISPATCH_KM } from '../../../utils/location.js'
import { getProfessionSuggestions, formatProfessionalName } from '../../../utils/professions.js'

export default function FindProfessionalsTab({
  filteredProfessionals = [],
  uniqueSpecs = [],
  profSearch = '',
  setProfSearch = () => {},
  profSpec = '',
  setProfSpec = () => {},
  patientCoords = null,
  bookedProfessionalIds = new Set(),
  onSetPatientCoords = null,
  onBook = () => {},
}) {
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [radiusKm, setRadiusKm] = useState(20)
  const [showClosestFallback, setShowClosestFallback] = useState(true)

  const { locating, locError, setLocError, requestLocation: handleUseLocation } =
    useAutoGeolocation({
      enabled: !patientCoords && Boolean(onSetPatientCoords),
      onCoords: (coords) => {
        setShowClosestFallback(true)
        if (onSetPatientCoords) {
          onSetPatientCoords(coords)
        }
      },
    })

  const rankedProfessionals = useMemo(
    () =>
      enrichProfessionalsWithProximity(
        dedupeProfessionals(filteredProfessionals),
        patientCoords
      ),
    [filteredProfessionals, patientCoords]
  )

  const { primaryResults, nearbyFallbackResults, hasOutOfAreaMatch, isOutOfRegion } = useMemo(() => {
    if (!patientCoords || radiusKm === 'all') {
      return {
        primaryResults: rankedProfessionals,
        nearbyFallbackResults: [],
        hasOutOfAreaMatch: false,
        isOutOfRegion: false,
      }
    }

    const withDistance = rankedProfessionals.filter((p) => p._distanceKm !== null)
    const withoutDistance = rankedProfessionals.filter((p) => p._distanceKm === null)

    const inRadius = withDistance.filter((p) => p._distanceKm <= Number(radiusKm))
    const outsideRadiusLocal = withDistance.filter(
      (p) => p._distanceKm > Number(radiusKm) && p._distanceKm <= MAX_LOCAL_DISPATCH_KM
    )
    const allFarAway =
      withDistance.length > 0 &&
      inRadius.length === 0 &&
      outsideRadiusLocal.length === 0

    if (inRadius.length > 0) {
      return {
        primaryResults: [...inRadius, ...withoutDistance],
        nearbyFallbackResults: [],
        hasOutOfAreaMatch: false,
        isOutOfRegion: false,
      }
    }

    if (allFarAway) {
      return {
        primaryResults: [],
        nearbyFallbackResults: [],
        hasOutOfAreaMatch: false,
        isOutOfRegion: true,
      }
    }

    return {
      primaryResults: [],
      nearbyFallbackResults: outsideRadiusLocal.slice(0, 6),
      hasOutOfAreaMatch: outsideRadiusLocal.length > 0,
      isOutOfRegion: false,
    }
  }, [rankedProfessionals, patientCoords, radiusKm])

  const suggestions = useMemo(
    () => getProfessionSuggestions(profSearch),
    [profSearch]
  )

  const cancelSearch = () => {
    setProfSearch('')
    setShowSuggestions(false)
  }

  const clearAllFilters = () => {
    setProfSearch('')
    setProfSpec('')
    setShowSuggestions(false)
    setRadiusKm('all')
    setShowClosestFallback(true)
  }

  const hasActiveFilter = Boolean(profSearch || profSpec)

  const renderCard = (p, { isNearbyFallback = false } = {}) => {
    const areas = p.serviceAreas || p.service_areas || []
    const isBooked =
      bookedProfessionalIds?.has(String(p.id)) ||
      (p.professional_id != null && bookedProfessionalIds?.has(String(p.professional_id)))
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
        {(p._distanceKm !== null || areas.length > 0 || isNearbyFallback) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {p._distanceKm !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                  isNearbyFallback
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : p._isInArea
                    ? 'bg-orange-50 text-orange-700 border border-orange-200'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                <Clock className="h-3 w-3" />
                {p._distanceKm} km · ~{p._etaMin} min
                {isNearbyFallback ? ' · Closest' : ''}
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
            disabled={isBooked}
            onClick={() => !isBooked && onBook(p)}
            className={
              isBooked
                ? 'px-4 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-500 cursor-not-allowed'
                : 'px-4 py-1.5 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover transition shadow-sm'
            }
            title={isBooked ? 'You already have an active booking with this professional' : undefined}
          >
            {isBooked ? 'Booked' : 'Book Visit'}
          </button>
        </div>
      </div>
    )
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

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {patientCoords && (
            <select
              value={radiusKm}
              onChange={(e) => {
                const val = e.target.value === 'all' ? 'all' : Number(e.target.value)
                setRadiusKm(val)
                setShowClosestFallback(true)
              }}
              className="rounded-full border border-cw-border bg-white px-3.5 py-2 text-xs font-bold text-cw-heading"
            >
              <option value={5}>Within 5 km</option>
              <option value={10}>Within 10 km</option>
              <option value={20}>Within 20 km</option>
              <option value={50}>Within 50 km</option>
              <option value="all">Any distance</option>
            </select>
          )}

          <button
            type="button"
            onClick={handleUseLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-4 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100 disabled:opacity-60"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            {locating
              ? 'Detecting location…'
              : patientCoords
              ? 'Refresh My Location'
              : 'Sort by Nearest to Me'}
          </button>

          {patientCoords && onSetPatientCoords && (
            <button
              type="button"
              onClick={() => {
                onSetPatientCoords(null)
                setLocError('')
              }}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              title="Clear GPS filter"
            >
              <X className="h-3.5 w-3.5" />
              Clear GPS
            </button>
          )}
        </div>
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
            className="w-full pl-10 pr-20 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />
          {profSearch && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                cancelSearch()
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              aria-label="Cancel search"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          )}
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
        {(hasActiveFilter || (patientCoords && radiusKm !== 'all')) && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-cw-border bg-white text-xs font-bold text-cw-muted hover:text-cw-heading hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Results */}
      {primaryResults.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {primaryResults.map((p) => renderCard(p))}
        </div>
      ) : isOutOfRegion ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-amber-950">
                Location not set or outside Abuja &amp; Keffi
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Your detected location appears far from our current service region. Clear GPS or tap &ldquo;Search Any Distance&rdquo; to browse all approved clinicians.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onSetPatientCoords && (
                <button
                  type="button"
                  onClick={() => {
                    onSetPatientCoords(null)
                    setLocError('')
                  }}
                  className="rounded-full border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                >
                  Clear GPS
                </button>
              )}
              <button
                type="button"
                onClick={() => setRadiusKm('all')}
                className="rounded-full bg-cw-primary px-3.5 py-1.5 text-xs font-bold text-white hover:bg-cw-primary-hover"
              >
                Search Any Distance
              </button>
            </div>
          </div>
        </div>
      ) : hasOutOfAreaMatch ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-amber-950">
                No professionals available within {radiusKm} km of your area
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                {showClosestFallback
                  ? 'Showing the closest verified clinicians outside your selected radius below.'
                  : 'Expand your search radius or clear filters to browse more clinicians.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowClosestFallback((v) => !v)}
                className="rounded-full border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                {showClosestFallback ? 'Hide Closest' : 'Show Closest'}
              </button>
              <button
                type="button"
                onClick={() => setRadiusKm('all')}
                className="rounded-full bg-cw-primary px-3.5 py-1.5 text-xs font-bold text-white hover:bg-cw-primary-hover"
              >
                Search Any Distance
              </button>
            </div>
          </div>

          {showClosestFallback && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {nearbyFallbackResults.map((p) => renderCard(p, { isNearbyFallback: true }))}
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          icon="🔍"
          title={
            patientCoords && radiusKm !== 'all'
              ? `No professionals around you within ${radiusKm} km`
              : 'No professionals match your filter'
          }
          description={
            patientCoords && radiusKm !== 'all'
              ? 'Try expanding the radius to Any distance or clearing your search and specialty filters.'
              : 'Try canceling your search or clearing the specialty filter to view all available approved clinicians.'
          }
          action={hasActiveFilter || radiusKm !== 'all' ? 'Reset All Filters' : ''}
          onAction={hasActiveFilter || radiusKm !== 'all' ? clearAllFilters : null}
        />
      )}
    </div>
  )
}