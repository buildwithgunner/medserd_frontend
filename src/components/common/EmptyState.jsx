export default function EmptyState({
  icon = '📋',
  title = 'Nothing here yet',
  description = '',
  action = '',
  onAction = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl bg-white border border-slate-200 shadow-sm">
      <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center text-3xl mb-4 text-emerald-700">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-slate-900 mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-slate-500 max-w-md leading-relaxed mb-6">
          {description}
        </p>
      )}
      {action && onAction && (
        <button
          onClick={onAction}
          className="inline-flex items-center justify-center px-6 py-2.5 rounded-full text-sm font-semibold bg-emerald-600 !text-white hover:bg-emerald-700 shadow-sm transition transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
        >
          {action} →
        </button>
      )}
    </div>
  )
}
