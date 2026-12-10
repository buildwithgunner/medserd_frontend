import { Link } from 'react-router-dom'

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 font-sans text-slate-800">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Privacy Policy</h1>
            <p className="text-sm text-slate-500 mt-1">Last updated: December 2026</p>
          </div>
          <Link
            to="/"
            className="text-sm font-semibold text-emerald-700 hover:underline"
          >
            Back to Medserd
          </Link>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">1. Information We Collect</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Medserd collects account details you provide during registration or Google Sign-In
            (such as your name, email address, and selected account role), as well as medical
            consultation and dispatch details necessary to connect patients with healthcare
            professionals.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">2. How We Use Your Information</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            We use your information to authenticate your account, facilitate in-home medical
            consultations and dispatches, verify licensed healthcare providers, and send
            essential service notifications.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">3. Google OAuth Data</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            When you sign in with Google, we only request access to your basic profile
            information (name and email address) to create and authenticate your Medserd account.
            We do not sell or share your personal data with third-party advertisers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">4. Data Security & Retention</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            We protect your data using encrypted HTTPS connections and access-controlled servers.
            You may request updates or deletion of your account data at any time.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">5. Contact Us</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            If you have questions about this Privacy Policy, contact us at{' '}
            <a href="mailto:support@medserd.com" className="text-emerald-700 font-medium underline">
              support@medserd.com
            </a>.
          </p>
        </section>
      </div>
    </div>
  )
}
