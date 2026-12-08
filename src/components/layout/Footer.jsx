import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="bg-cw-dark-green text-white pt-14 pb-8 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">

          {/* ── Brand ── */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cw-primary flex items-center justify-center text-white shadow-sm">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  <path d="M12 5v14" /><path d="M5 12h14" />
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-extrabold tracking-tight text-white">
                  Care<span className="text-cw-primary">Well</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-200">
                  HomeVisit Health
                </span>
              </div>
            </Link>
            <p className="text-sm text-emerald-100/80 leading-relaxed max-w-sm">
              Compassionate, convenient home-based medical care connecting verified African clinical professionals with patients and families.
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs text-emerald-200">
              <span className="w-2 h-2 rounded-full bg-cw-primary inline-block" />
              <span>MDCN & NMCN Verified Clinicians</span>
            </div>
          </div>

          {/* ── Quick Links ── */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm text-emerald-100/80">
              <li><Link to="/" className="hover:text-white transition">Home</Link></li>
              <li><Link to="/services" className="hover:text-white transition">Services</Link></li>
              <li><Link to="/doctors" className="hover:text-white transition">Doctors</Link></li>
              <li><Link to="/about" className="hover:text-white transition">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-white transition">Contact</Link></li>
            </ul>
          </div>

          {/* ── Our Services ── */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Our Services</h4>
            <ul className="space-y-2.5 text-sm text-emerald-100/80">
              <li><Link to="/services" className="hover:text-white transition">Primary Care & Consultations</Link></li>
              <li><Link to="/services" className="hover:text-white transition">Skilled Nursing & Dressing</Link></li>
              <li><Link to="/services" className="hover:text-white transition">Physiotherapy & Mobility</Link></li>
              <li><Link to="/services" className="hover:text-white transition">Pediatric Wellness</Link></li>
              <li><Link to="/services" className="hover:text-white transition">Lab Sample Collection</Link></li>
            </ul>
          </div>

          {/* ── Get In Touch ── */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Get In Touch</h4>
            <div className="space-y-3 text-sm text-emerald-100/80">
              <div className="flex items-start gap-2.5">
                <span>📞</span>
                <span>+1 (555) 246-9630</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span>✉️</span>
                <span>info@carewell-clinic.com</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span>📍</span>
                <span>123 Wellness Drive, Lagos, NG</span>
              </div>
              <div className="pt-2 text-xs text-amber-200">
                🚨 Emergency? Call 911 / 112 immediately.
              </div>
            </div>
          </div>

        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-emerald-200/70 gap-4">
          <span>© 2026 CareWell HomeVisit Health. All rights reserved.</span>
          <div className="flex items-center gap-6">
            <a href="#privacy" className="hover:text-white transition">Privacy Policy</a>
            <a href="#terms" className="hover:text-white transition">Terms & Conditions</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
