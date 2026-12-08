import { useState } from 'react'
import Navbar from '../components/layout/Navbar.jsx'
import Footer from '../components/layout/Footer.jsx'

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' })
  const [sent, setSent] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setSent(true)
  }

  return (
    <div className="min-h-screen bg-cw-page flex flex-col font-sans text-cw-body">
      <Navbar />

      {/* ── Banner ── */}
      <section className="bg-gradient-to-br from-[#f8fffd] via-[#eafbf7] to-[#d6f6ee] py-14 lg:py-20 border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="px-3 py-1 rounded-full bg-cw-primary-light text-cw-dark-green text-xs font-bold uppercase tracking-wider">
              Support & Inquiries
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-cw-heading tracking-tight">
              Get in Touch with Our <span className="text-cw-primary">Care Team</span>
            </h1>
            <p className="text-base sm:text-lg text-cw-muted leading-relaxed">
              Have questions about booking a home visit, scheduling for a family member, or joining our clinical network? We are here to help.
            </p>
          </div>
        </div>
      </section>

      {/* ── Contact Section ── */}
      <section className="py-16 lg:py-24 bg-white border-b border-cw-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">

            {/* Left Contact Information */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-cw-primary">Direct Contact</span>
                <h2 className="text-2xl font-extrabold text-cw-heading mt-1">Our Offices & Hotline</h2>
                <p className="text-sm text-cw-muted mt-2">
                  Reach our patient support desk during operating hours or submit a message anytime.
                </p>
              </div>

              <div className="space-y-4">
                {[
                  { icon: '📌', title: 'Headquarters', desc: '123 Wellness Drive, Victoria Island, Lagos, Nigeria' },
                  { icon: '📞', title: 'Support Hotline', desc: '+1 (555) 246-9630 (Toll-Free 8am–8pm)' },
                  { icon: '✉️', title: 'Email Assistance', desc: 'support@carewell-health.test' },
                  { icon: '🕒', title: 'Operating Hours', desc: 'Monday – Sunday: 7:00 AM – 9:00 PM' },
                ].map(item => (
                  <div key={item.title} className="flex items-start gap-3.5 p-4 rounded-2xl bg-cw-bg-page border border-cw-border">
                    <span className="text-2xl shrink-0">{item.icon}</span>
                    <div>
                      <h4 className="text-sm font-bold text-cw-heading">{item.title}</h4>
                      <p className="text-xs text-cw-muted mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                🚨 <strong>Medical Emergency Notice:</strong> For immediate, life-threatening symptoms, please call local emergency numbers (911 / 112) or proceed to the nearest emergency room.
              </div>
            </div>

            {/* Right Contact Form */}
            <div className="lg:col-span-7">
              <div className="bg-cw-bg-page rounded-3xl p-8 sm:p-10 border border-cw-border shadow-xs">
                {sent ? (
                  <div className="py-12 text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl font-bold mx-auto">
                      ✓
                    </div>
                    <h3 className="text-2xl font-extrabold text-cw-heading">Message Sent Successfully!</h3>
                    <p className="text-sm text-cw-muted max-w-md mx-auto leading-relaxed">
                      Thank you for contacting CareWell Health. Our patient coordinator will review your inquiry and follow up shortly.
                    </p>
                    <button
                      onClick={() => { setSent(false); setForm({ name: '', email: '', phone: '', message: '' }); }}
                      className="px-6 py-2.5 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-sm transition"
                    >
                      Send Another Message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                      <h3 className="text-xl font-bold text-cw-heading">Send a Direct Message</h3>
                      <p className="text-xs text-cw-muted mt-1">We typically reply within 2 to 4 business hours.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={form.name}
                          onChange={e => setForm({ ...form, name: e.target.value })}
                          placeholder="e.g. Amara Adeyemi"
                          className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={form.email}
                          onChange={e => setForm({ ...form, email: e.target.value })}
                          placeholder="you@example.com"
                          className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={e => setForm({ ...form, phone: e.target.value })}
                        placeholder="+234 800 000 0000"
                        className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                        Message / Question *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={form.message}
                        onChange={e => setForm({ ...form, message: e.target.value })}
                        placeholder="How can we assist you with home healthcare services?"
                        className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 resize-y"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md transition"
                    >
                      Send Message →
                    </button>
                  </form>
                )}
              </div>
            </div>

          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
