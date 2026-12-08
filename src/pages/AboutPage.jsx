import { Link } from 'react-router-dom'
import Navbar from '../components/layout/Navbar.jsx'
import Footer from '../components/layout/Footer.jsx'

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-cw-page flex flex-col font-sans text-cw-body">
      <Navbar />

      {/* ── Banner ── */}
      <section className="bg-gradient-to-br from-[#f8fffd] via-[#eafbf7] to-[#d6f6ee] py-14 lg:py-20 border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="px-3 py-1 rounded-full bg-cw-primary-light text-cw-dark-green text-xs font-bold uppercase tracking-wider">
              About CareWell Health
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-cw-heading tracking-tight">
              Bringing <span className="text-cw-primary">World-Class Healthcare</span><br />
              to Your Doorstep.
            </h1>
            <p className="text-base sm:text-lg text-cw-muted leading-relaxed">
              CareWell HomeVisit Health connects verified African medical practitioners with patients and families who deserve high-quality, compassionate clinical care without leaving their homes.
            </p>
          </div>
        </div>
      </section>

      {/* ── Mission & Story ── */}
      <section className="py-16 lg:py-24 bg-white border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">

            <div className="lg:col-span-5 relative">
              <div className="relative rounded-3xl overflow-hidden shadow-xl border border-cw-border">
                <img
                  src="/nurse-care.jpg"
                  alt="African nurse providing compassionate home visit care"
                  className="w-full h-[420px] object-cover"
                  onError={(e) => { e.target.src = '/hero.png' }}
                />
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-lg border border-cw-border flex items-center gap-3">
                  <span className="text-2xl">🛡️</span>
                  <div>
                    <strong className="block text-xs font-bold text-cw-heading">100% Manually Verified</strong>
                    <span className="text-[11px] text-cw-muted">MDCN & NMCN verified qualifications</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <span className="text-xs font-bold uppercase tracking-wider text-cw-primary">Our Mission</span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-cw-heading">
                Reimagining Patient Care with <span className="text-cw-primary">Home-First Medicine</span>
              </h2>
              <p className="text-sm sm:text-base text-cw-muted leading-relaxed">
                Hospital commutes and congested waiting rooms often discourage individuals from seeking timely clinical attention. CareWell addresses this barrier by dispatching licensed doctors, registered nurses, and physiotherapists directly to patients.
              </p>
              <p className="text-sm sm:text-base text-cw-muted leading-relaxed">
                Every practitioner on our platform is evaluated against official clinical licensing standards. Consultations, vital measurements, and electronic prescriptions are securely documented in your private patient portal for seamless healthcare continuity.
              </p>

              <div className="pt-2">
                <Link
                  to="/doctors"
                  className="inline-flex items-center px-6 py-3 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md transition"
                >
                  Meet Our Clinicians →
                </Link>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── 4 Pillars / Core Values ── */}
      <section className="py-16 lg:py-24 bg-cw-bg-page border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-12">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-cw-primary">Our Core Values</span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-cw-heading mt-2">
              What Defines CareWell
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-left">
            {[
              { icon: '🏠', title: 'Home-First Care', desc: 'Healthcare delivered where patients feel most at ease, reducing stress and eliminating hospital commute burdens.' },
              { icon: '✅', title: 'Verified Clinicians', desc: 'Strict verification of credentials, MDCN/NMCN licensing, and background checks for all practitioners.' },
              { icon: '🔒', title: 'Strict Privacy', desc: 'Encrypted patient records, private addresses, and secure electronic prescriptions accessible only to you and your clinician.' },
              { icon: '🤝', title: 'Community Access', desc: 'Expanding timely healthcare access to families, children, and elderly individuals across every community.' },
            ].map(p => (
              <div key={p.title} className="p-7 rounded-3xl bg-white border border-cw-border shadow-xs hover:border-cw-primary hover:shadow-sm transition">
                <div className="text-3xl mb-4">{p.icon}</div>
                <h3 className="text-base font-bold text-cw-heading mb-2">{p.title}</h3>
                <p className="text-xs text-cw-muted leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
