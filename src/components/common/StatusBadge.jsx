export default function StatusBadge({ status }) {
  const normalized = (status || '').toLowerCase()

  const styles = {
    pending: 'bg-amber-100 text-amber-800 border-amber-200',
    confirmed: 'bg-sky-100 text-sky-800 border-sky-200',
    accepted: 'bg-sky-100 text-sky-800 border-sky-200',
    completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  }

  const labels = {
    pending: 'Pending',
    confirmed: 'Accepted',
    accepted: 'Accepted',
    completed: 'Completed',
    cancelled: 'Cancelled',
  }

  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${
        styles[normalized] || styles.cancelled
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-70" />
      {labels[normalized] || status || 'Unknown'}
    </span>
  )
}
