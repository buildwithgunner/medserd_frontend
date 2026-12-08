import StatusBadge from '../../../components/common/StatusBadge.jsx'

export default function BookVisitTab({
  professionals,
  services,
  bookingForm,
  setBookingForm,
  bookingErrors,
  submitting,
  bookingSuccess,
  onSubmit,
  onResetSuccess,
  onGoToBookings,
}) {
  if (bookingSuccess) {
    return (
      <div className="p-8 sm:p-12 text-center rounded-3xl bg-white border border-cw-border shadow-sm space-y-4 max-w-3xl mx-auto">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl font-bold mx-auto">
          ✓
        </div>
        <h2 className="text-2xl font-extrabold text-cw-heading">
          Home Visit Request Submitted!
        </h2>
        <p className="text-sm text-cw-muted max-w-md mx-auto leading-relaxed">
          Your visit request has been recorded with reference{' '}
          <strong>#{bookingSuccess.id}</strong>. The practitioner will review your
          location and clinical notes.
        </p>
        <div className="pt-2">
          <StatusBadge status={bookingSuccess.status || 'pending'} />
        </div>
        <div className="pt-4 flex flex-wrap justify-center gap-3">
          <button
            onClick={onGoToBookings}
            className="px-6 py-2.5 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-sm transition"
          >
            View My Bookings →
          </button>
          <button
            onClick={onResetSuccess}
            className="px-6 py-2.5 rounded-full text-xs font-semibold border border-cw-border bg-white text-cw-heading hover:bg-cw-bg-soft transition"
          >
            Request Another Visit
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
          Request a Home Medical Visit
        </h1>
        <p className="text-sm text-cw-muted mt-1">
          Select a verified clinical practitioner, specify your location, and
          describe your health concern.
        </p>
      </header>

      <form
        onSubmit={onSubmit}
        className="p-6 sm:p-8 rounded-3xl bg-white border border-cw-border shadow-xs space-y-5"
        noValidate
      >
        {/* Professional + Service */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="professional_id"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
            >
              Assigned Professional *
            </label>
            <select
              id="professional_id"
              required
              value={bookingForm.professional_id}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, professional_id: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            >
              <option value="">Select an approved clinician…</option>
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.specialization}
                  {p.hourly_rate
                    ? ` ($${parseFloat(p.hourly_rate).toFixed(0)}/hr)`
                    : ''}
                </option>
              ))}
            </select>
            {bookingErrors.professional_id && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {bookingErrors.professional_id[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="service_id"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
            >
              Medical Service / Category
            </label>
            <select
              id="service_id"
              value={bookingForm.service_id}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, service_id: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            >
              <option value="">Select a category (optional)…</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name || s.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date & Time */}
        <div>
          <label
            htmlFor="scheduled_at"
            className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
          >
            Preferred Date & Time *
          </label>
          <input
            id="scheduled_at"
            type="datetime-local"
            required
            min={new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16)}
            value={bookingForm.scheduled_at}
            onChange={(e) =>
              setBookingForm({ ...bookingForm, scheduled_at: e.target.value })
            }
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />
          {bookingErrors.scheduled_at && (
            <p className="text-xs text-red-600 mt-1" role="alert">
              {bookingErrors.scheduled_at[0]}
            </p>
          )}
        </div>

        {/* Patient name + phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="patient_name"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
            >
              Patient Full Name *
            </label>
            <input
              id="patient_name"
              type="text"
              required
              value={bookingForm.patient_name}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, patient_name: e.target.value })
              }
              placeholder="e.g. John Doe"
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            />
            {bookingErrors.patient_name && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {bookingErrors.patient_name[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="patient_phone"
              className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
            >
              Contact Phone Number *
            </label>
            <input
              id="patient_phone"
              type="tel"
              required
              value={bookingForm.patient_phone}
              onChange={(e) =>
                setBookingForm({ ...bookingForm, patient_phone: e.target.value })
              }
              placeholder="+234 800 000 0000"
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            />
            {bookingErrors.patient_phone && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {bookingErrors.patient_phone[0]}
              </p>
            )}
          </div>
        </div>

        {/* Address */}
        <div>
          <label
            htmlFor="address"
            className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
          >
            Visit Residential Address *
          </label>
          <input
            id="address"
            type="text"
            required
            value={bookingForm.address}
            onChange={(e) =>
              setBookingForm({ ...bookingForm, address: e.target.value })
            }
            placeholder="Apartment, building number, street, and district"
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />
          {bookingErrors.address && (
            <p className="text-xs text-red-600 mt-1" role="alert">
              {bookingErrors.address[0]}
            </p>
          )}
        </div>

        {/* Concern description */}
        <div>
          <label
            htmlFor="concern_description"
            className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5"
          >
            Symptoms / Clinical Concern Description *
          </label>
          <textarea
            id="concern_description"
            required
            rows={4}
            value={bookingForm.concern_description}
            onChange={(e) =>
              setBookingForm({
                ...bookingForm,
                concern_description: e.target.value,
              })
            }
            placeholder="Please describe symptoms, duration, current medications, or requested nursing care…"
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20 resize-y"
          />
          {bookingErrors.concern_description && (
            <p className="text-xs text-red-600 mt-1" role="alert">
              {bookingErrors.concern_description[0]}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md hover:shadow-lg transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? 'Submitting Request…' : 'Submit Home Visit Request →'}
        </button>
      </form>
    </div>
  )
}