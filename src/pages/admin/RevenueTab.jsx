import { useMemo, useState } from 'react'

function formatNaira(amount) {
  const num = Number(amount) || 0
  return `₦${num.toLocaleString('en-NG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`
}

function getBookingAmountNaira(booking) {
  if (booking?.amount_paid_kobo != null && booking.amount_paid_kobo !== '') {
    return Number(booking.amount_paid_kobo) / 100
  }
  if (booking?.total_amount != null && booking.total_amount !== '') {
    return Number(booking.total_amount)
  }
  if (booking?.service?.base_price != null) {
    return Number(booking.service.base_price)
  }
  return 15000
}

export default function RevenueTab({ bookings = [], stats = null }) {
  const [statusFilter, setStatusFilter] = useState('all')

  const metrics = useMemo(() => {
    let grossCollected = 0
    let escrowPending = 0
    let refunded = 0
    let paidCount = 0

    for (const b of bookings) {
      const amount = getBookingAmountNaira(b)
      const payStatus = (b.payment_status || 'unpaid').toLowerCase()

      if (payStatus === 'paid' || payStatus === 'escrow_held' || b.paid_at) {
        grossCollected += amount
        paidCount += 1
        if (b.status !== 'completed' && payStatus !== 'released') {
          escrowPending += amount
        }
      } else if (payStatus === 'refunded') {
        refunded += amount
      }
    }

    const platformFeeRate = 0.1
    const estimatedCommission = grossCollected * platformFeeRate
    const clinicianPayouts = Math.max(0, grossCollected - estimatedCommission)

    return {
      grossCollected: stats?.total_revenue ?? grossCollected,
      escrowPending: stats?.escrow_pending ?? escrowPending,
      refunded: stats?.total_refunded ?? refunded,
      estimatedCommission: stats?.platform_commission ?? estimatedCommission,
      clinicianPayouts: stats?.clinician_payouts ?? clinicianPayouts,
      paidCount,
    }
  }, [bookings, stats])

  const filteredRows = useMemo(() => {
    return bookings.filter((b) => {
      const payStatus = (b.payment_status || 'unpaid').toLowerCase()
      if (statusFilter === 'all') return true
      if (statusFilter === 'paid') return payStatus === 'paid' || Boolean(b.paid_at)
      if (statusFilter === 'pending') return payStatus === 'pending' || payStatus === 'unpaid'
      return payStatus === statusFilter
    })
  }, [bookings, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Revenue & Escrow Ledger
          </h1>
          <p className="text-sm text-slate-500">
            Paystack collections, held escrow balances, and booking payment references.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'paid', label: 'Paid' },
            { id: 'pending', label: 'Pending / Unpaid' },
            { id: 'refunded', label: 'Refunded' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setStatusFilter(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                statusFilter === item.id
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Gross Collected
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatNaira(metrics.grossCollected)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.paidCount} paid booking{metrics.paidCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Held in Escrow
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatNaira(metrics.escrowPending)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active / pre-completion</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Est. Platform Fee (10%)
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatNaira(metrics.estimatedCommission)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Clinician share: {formatNaira(metrics.clinicianPayouts)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Refunded
          </p>
          <p className="mt-2 text-2xl font-extrabold text-amber-700">
            {formatNaira(metrics.refunded)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Reversed transactions</p>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No payment records match this filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((b) => {
                  const payStatus = (b.payment_status || 'unpaid').toLowerCase()
                  const badgeClass =
                    payStatus === 'paid'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : payStatus === 'refunded'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'

                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        #{b.id}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {b.patient_name || b.user?.name || 'Patient'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {b.service?.name || 'Home Visit'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        {b.payment_reference || '—'}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {formatNaira(getBookingAmountNaira(b))}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold capitalize ${badgeClass}`}
                        >
                          {payStatus}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}