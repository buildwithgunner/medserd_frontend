import { CreditCard, Banknote, Building2, Plus, Wallet, X } from 'lucide-react'

const PAYMENT_OPTIONS = [
  {
    id: 'cash',
    label: 'Cash on arrival',
    sub: 'Pay clinician directly after visit',
    icon: Banknote,
  },
  {
    id: 'paystack',
    label: 'Card / Paystack',
    sub: 'Instant escrow checkout via Paystack',
    icon: CreditCard,
  },
  {
    id: 'transfer',
    label: 'Bank Transfer',
    sub: 'Pay via instant bank transfer',
    icon: Building2,
  },
  {
    id: 'add_card',
    label: 'Add debit/credit card',
    sub: 'Save a new card for future visits',
    icon: Plus,
  },
]

export function getPaymentMethodLabel(methodId) {
  return PAYMENT_OPTIONS.find((o) => o.id === methodId)?.label || 'Card / Paystack'
}

export default function PaymentMethodModal({
  isOpen,
  selectedMethod = 'paystack',
  onSelectMethod,
  onClose,
  walletBalance = 0,
}) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 pb-6 shadow-2xl space-y-5">
        <div className="mx-auto h-1 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">Payment</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
            aria-label="Close payment modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Wallet / Balance Card */}
        <div className="rounded-2xl bg-gradient-to-br from-[#14532d] to-[#15803d] p-4 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
              <Wallet className="h-4 w-4" />
              Medserd Balance
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold">
              NGN
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight">
            ₦{Number(walletBalance || 0).toLocaleString()}
          </p>
        </div>

        {/* Radio List of Payment Methods */}
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {PAYMENT_OPTIONS.map((opt) => {
            const Icon = opt.icon
            const isSelected = selectedMethod === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectMethod?.(opt.id)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition ${
                  isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      isSelected
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {opt.label}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{opt.sub}</p>
                  </div>
                </div>

                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    isSelected
                      ? 'border-emerald-700 bg-emerald-700'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <span className="h-2 w-2 rounded-full bg-white" />}
                </span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-full bg-[#15803d] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#166534] transition"
        >
          Done
        </button>
      </div>
    </div>
  )
}
