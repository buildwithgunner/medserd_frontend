export default function Toast({ toast, onClose }) {
  if (!toast) return null

  const isError = toast.type === 'error'

  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-lg border text-sm font-semibold transition-all transform animate-bounce-short bg-white text-cw-heading border-cw-border">
      <div
        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${
          isError ? 'bg-red-500' : 'bg-cw-primary'
        }`}
      >
        {isError ? '!' : '✓'}
      </div>
      <span className="text-sm font-medium">{toast.message || toast.msg}</span>
      {onClose && (
        <button
          onClick={onClose}
          className="ml-2 text-cw-muted hover:text-cw-heading text-base font-bold leading-none p-1"
          aria-label="Close notification"
        >
          ×
        </button>
      )}
    </div>
  )
}
