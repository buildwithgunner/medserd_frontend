import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/layout/Navbar.jsx'
import Footer from '../components/layout/Footer.jsx'

const API_BASE = import.meta.env.VITE_API_BASE || 'https://api.medserd.com/api/v1'

const fallbackServices = [
  { id: 1, title: 'General Home Consultation', desc: 'Comprehensive physical exam, acute diagnosis, chronic condition review, and electronic prescriptions issued in your home.', icon: '🩺', duration: '45–60 min' },
  { id: 2, title: 'Skilled Nursing & Dressing', desc: 'Wound care, sterile dressing changes, catheter management, post-operative monitoring, and subcutaneous/IV medication administration.', icon: '🩹', duration: '30–60 min' },
  { id: 3, title: 'Physiotherapy & Mobility Rehab', desc: 'In-home rehabilitation for joint recovery, stroke recuperation, gait training, ergonomic adjustments, and targeted mobility exercises.', icon: '🤸', duration: '60 min' },
  { id: 4, title: 'Pediatric Home Care', desc: 'Gentle, child-friendly in-home assessments for infants and young children, developmental milestone reviews, and mild illness treatments.', icon: '👶', duration: '45 min' },
  { id: 5, title: 'Cardiology Health Check', desc: 'Cardiovascular evaluations, blood pressure titration, resting heart rate analysis, ECG review, and follow-up management for hypertension.', icon: '❤️', duration: '45 min' },
  { id: 6, title: 'Diagnostic Lab Sample Collection', desc: 'Certified phlebotomists collecting blood specimens, urine tests, and diagnostic swabs safely in your home with accredited laboratory turnaround.', icon: '🧪', duration: '20–30 min' },
]

export default function ServicesPage() {
  const [services, setServices] = useState(fallbackServices)

  useEffect(() => {
    fetch(`${API_BASE}/services`)
      .then(r => r.json())
      .then(d => {
        if (d?.data?.length) setServices(d.data)
      })
      .catch(() => {})
  }, [])

  return (
    <div className="min-h-screen bg-cw-page flex flex-col font-sans text-cw-body">
      <Navbar />

      {/* ── Banner ── */}
      <section className="bg-gradient-to-br from-[#f8fffd] via-[#eafbf7] to-[#d6f6ee] py-14 lg:py-20 border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="px-3 py-1 rounded-full bg-cw-primary-light text-cw-dark-green text-xs font-bold uppercase tracking-wider">
              CareWell Medical Specialties
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-cw-heading tracking-tight">
              Comprehensive Healthcare,<br />
              <span className="text-cw-primary">Delivered at Home.</span>
            </h1>
            <p className="text-base sm:text-lg text-cw-muted leading-relaxed">
              Skip hospital traffic and waiting rooms. Our certified doctors and registered nurses deliver high-standard clinical evaluations, nursing care, and physical therapy directly to your residence.
            </p>
            <div className="pt-2">
              <Link
                to="/register"
                className="inline-flex items-center px-6 py-3 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md transition"
              >
                Book a Home Visit Now →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Services Catalog ── */}
      <section className="py-16 lg:py-24 bg-white border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {services.map((s, idx) => (
              <article
                key={s.id || idx}
                className="bg-cw-bg-page rounded-3xl p-7 border border-cw-border hover:border-cw-primary hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="w-14 h-14 rounded-2xl bg-white border border-cw-border flex items-center justify-center text-3xl shadow-xs">
                      {s.icon || '🩺'}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-cw-primary-light text-cw-dark-green text-xs font-bold">
                      {s.duration || 'In-Home'}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-cw-heading">{s.title || s.name}</h3>
                  <p className="text-sm text-cw-muted mt-2.5 leading-relaxed">
                    {s.desc || s.description || 'Attentive clinical care provided by licensed healthcare professionals.'}
                  </p>

                  <div className="mt-6 pt-5 border-t border-cw-border space-y-2 text-xs text-cw-muted">
                    <div className="flex items-center gap-2">
                      <span className="text-cw-primary font-bold">✓</span>
                      <span>Vital signs assessment & physical check</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-cw-primary font-bold">✓</span>
                      <span>Electronic prescription & treatment notes</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-cw-primary font-bold">✓</span>
                      <span>Private clinical record documentation</span>
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-5 border-t border-cw-border flex items-center justify-between gap-4">
                  <span className="text-xs text-cw-muted">Sanitized Equipment</span>
                  <Link
                    to="/register"
                    className="inline-flex items-center px-4 py-2 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-sm transition"
                  >
                    Request Visit →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Safety & Hygiene Protocols ── */}
      <section className="py-16 bg-cw-bg-page border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-cw-primary">
            Safety & Clinical Standards
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-cw-heading mt-2">
            Hospital-Grade Safety in Your Living Room
          </h2>
          <p className="text-sm sm:text-base text-cw-muted mt-2 max-w-xl mx-auto">
            Our visiting medical professionals adhere to strict clinical hygiene protocols for every home consultation.
          </p>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-left">
            {[
              { icon: '🛡️', title: 'Board-Certified Staff', desc: 'Only healthcare professionals with active MDCN/NMCN certifications are approved.' },
              { icon: '✨', title: 'Sterile Diagnostics', desc: 'Single-use needles, sterile dressings, and calibrated medical diagnostic instruments.' },
              { icon: '⏱️', title: 'Punctual Dispatch', desc: 'Assigned doctors and nurses arrive promptly within your confirmed booking window.' },
            ].map(p => (
              <div key={p.title} className="p-6 rounded-2xl bg-white border border-cw-border shadow-xs">
                <div className="text-3xl mb-3">{p.icon}</div>
                <h4 className="text-base font-bold text-cw-heading">{p.title}</h4>
                <p className="text-xs text-cw-muted mt-1.5 leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
