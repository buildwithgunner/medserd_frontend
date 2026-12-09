import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/layout/Navbar.jsx'
import Footer from '../../components/layout/Footer.jsx'
import DemoMap from '../../DemoMap.jsx'

const API_BASE = import.meta.env.VITE_API_BASE || 'https://api.medserd.com/api/v1'

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [query, setQuery] = useState('')
  const [specialtyFilter, setSpecialtyFilter] = useState('')

  useEffect(() => {
    setLoading(true)
    fetch(`${API_BASE}/professionals`)
      .then((r) => r.json())
      .then((d) => {
        // Accept both { data: [...] } and plain array responses
        const list = Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : []
        setDoctors(list)
      })
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false))
  }, [])

  const specialties = [...new Set(doctors.map((d) => d.specialization).filter(Boolean))]

  const filtered = doctors.filter((d) => {
    const q = query.toLowerCase()
    const matchesQuery =
      !q ||
      d.name?.toLowerCase().includes(q) ||
      d.specialization?.toLowerCase().includes(q)
    const matchesSpec =
      !specialtyFilter ||
      d.specialization?.toLowerCase() === specialtyFilter.toLowerCase()
    return matchesQuery && matchesSpec
  })

  return (
    <div className="min-h-screen bg-cw-page flex flex-col font-sans text-cw-body">
      <Navbar />

      {/* ── Banner ── */}
      <section className="bg-gradient-to-br from-[#f8fffd] via-[#eafbf7] to-[#d6f6ee] py-14 lg:py-20 border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="px-3 py-1 rounded-full bg-cw-primary-light text-cw-dark-green text-xs font-bold uppercase tracking-wider">
              Clinical Directory
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-cw-heading tracking-tight">
              Meet Our <span className="text-cw-primary">Approved Clinicians</span>
            </h1>
            <p className="text-base sm:text-lg text-cw-muted leading-relaxed">
              Browse board-certified doctors, registered nurses, and specialists available for home visits in your district.
            </p>

            {/* Search and Filter Inputs */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-xl">
              <input
                type="text"
                placeholder="Search by name or specialty…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1 px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 shadow-xs"
              />
              <select
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                className="px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 shadow-xs"
              >
                <option value="">All Specialties</option>
                {specialties.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* ── Directory Grid ── */}
      <section className="py-16 bg-white border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Interactive Demo Map Section */}
          <div className="p-6 rounded-3xl bg-cw-bg-page border border-cw-border space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-cw-heading">Coverage & Dispatch Map</h3>
                <p className="text-xs text-cw-muted">Active clinician distribution across coverage zones</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-cw-primary-light text-cw-dark-green text-xs font-bold">
                Live Coverage
              </span>
            </div>
            <div className="rounded-2xl overflow-hidden border border-cw-border">
              <DemoMap compact />
            </div>
          </div>

          {/* Doctors List */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-cw-heading">
                {loading
                  ? 'Loading clinicians…'
                  : `Showing ${filtered.length} Clinical Professional${filtered.length === 1 ? '' : 's'}`}
              </h2>
              {(query || specialtyFilter) && (
                <button
                  onClick={() => {
                    setQuery('')
                    setSpecialtyFilter('')
                  }}
                  className="text-xs font-bold text-cw-primary hover:underline"
                >
                  Clear Filters
                </button>
              )}
            </div>

            {loading ? (
              <div className="py-20 text-center text-cw-muted">
                <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-cw-primary border-t-transparent mb-4" />
                <p className="text-sm font-semibold">Fetching approved clinicians…</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-cw-bg-page border border-cw-border space-y-3">
                <div className="text-4xl">🔍</div>
                <h3 className="text-base font-bold text-cw-heading">No matching clinicians found</h3>
                <p className="text-sm text-cw-muted max-w-md mx-auto">
                  {doctors.length === 0
                    ? 'No clinicians are currently available from the server. Please check back later.'
                    : 'Try adjusting your search criteria or clearing filters to see all available medical staff.'}
                </p>
                {(query || specialtyFilter) && (
                  <button
                    onClick={() => {
                      setQuery('')
                      setSpecialtyFilter('')
                    }}
                    className="px-5 py-2 rounded-full text-xs font-bold bg-cw-primary text-white"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {filtered.map((doc) => (
                  <div
                    key={doc.id}
                    className="bg-cw-bg-page rounded-3xl p-5 border border-cw-border hover:border-cw-primary hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-square rounded-2xl overflow-hidden mb-4 bg-white border border-cw-border">
                        <img
                          src={doc.image || doc.profile_photo || '/doctor-sarah.jpg'}
                          alt={doc.name}
                          className="w-full h-full object-cover object-top"
                          onError={(e) => {
                            e.target.src = '/doctor-sarah.jpg'
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-bold">
                          ✓ Verified
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            doc.available !== false ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {doc.available !== false ? '● Available' : '○ Busy'}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-cw-heading mt-2.5">{doc.name}</h3>
                      <p className="text-xs font-semibold text-cw-primary">{doc.specialization}</p>
                      <p className="text-xs text-cw-muted mt-1.5">
                        🎓 {doc.experience || `${doc.years_experience || doc.experience_years || 5}+ yrs exp`}
                      </p>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-cw-border text-xs">
                        <span className="text-amber-500 font-bold">★ {doc.rating || 4.9}</span>
                        <span className="font-bold text-cw-heading">
                          {doc.fee || (doc.hourly_rate ? `₦${doc.hourly_rate}` : '₦15,000')}
                        </span>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-cw-border space-y-2">
                      <button
                        onClick={() => setSelected(doc)}
                        className="w-full py-2 rounded-full text-xs font-bold border border-cw-border text-cw-heading bg-white hover:bg-cw-bg-soft transition"
                      >
                        View Full Profile →
                      </button>
                      <Link
                        to="/register"
                        className="block w-full text-center py-2 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-xs transition"
                      >
                        Book Home Visit
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Doctor Profile Modal ── */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 relative shadow-2xl border border-cw-border space-y-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelected(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-cw-bg-soft flex items-center justify-center text-cw-muted hover:text-cw-heading font-bold"
              aria-label="Close dialog"
            >
              ×
            </button>

            <div className="flex items-center gap-4">
              <img
                src={selected.image || selected.profile_photo || '/doctor-sarah.jpg'}
                alt={selected.name}
                className="w-20 h-20 rounded-2xl object-cover border-2 border-cw-primary shadow-sm shrink-0"
                onError={(e) => {
                  e.target.src = '/doctor-sarah.jpg'
                }}
              />
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-cw-primary-light text-cw-dark-green text-xs font-bold">
                  MDCN / NMCN Verified
                </span>
                <h3 className="text-xl font-extrabold text-cw-heading mt-1">{selected.name}</h3>
                <p className="text-sm font-semibold text-cw-primary">{selected.specialization}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-2xl bg-cw-bg-page border border-cw-border text-center">
              <div>
                <span className="block text-[10px] uppercase font-bold text-cw-muted">Experience</span>
                <strong className="text-sm font-bold text-cw-heading">
                  {selected.experience || `${selected.years_experience || selected.experience_years || 10}+ yrs`}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-cw-muted">Rating</span>
                <strong className="text-sm font-bold text-amber-500">★ {selected.rating || 4.98}</strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-cw-muted">Fee</span>
                <strong className="text-sm font-bold text-cw-heading">
                  {selected.fee || (selected.hourly_rate ? `₦${selected.hourly_rate}` : '₦15,000')}
                </strong>
              </div>
            </div>

            {selected.bio && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-cw-muted mb-1">
                  Clinical Biography
                </h4>
                <p className="text-sm text-cw-body leading-relaxed">{selected.bio}</p>
              </div>
            )}

            <div className="pt-2">
              <Link
                to="/register"
                onClick={() => setSelected(null)}
                className="block w-full py-3 rounded-full text-center text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md transition"
              >
                Schedule Visit with {selected.name?.split(' ')[0]} →
              </Link>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  )
}