export default function AdminSidebar({
  user,
  tab,
  setTab,
  navItems = [],
  mobileMenuOpen,
  setMobileMenuOpen,
  onNavigateHome,
  onLogout,
}) {
  const baseItems = Array.isArray(navItems) ? navItems : []
  const hasKycItem = baseItems.some((item) => item?.id === 'kyc')
  const items = hasKycItem
    ? baseItems
    : [
        ...baseItems,
        {
          id: 'kyc',
          label: 'KYC Accreditation',
        },
      ]

  const renderBadge = (badge) => {
    if (badge === undefined || badge === null || badge === 0 || badge === false) {
      return null
    }
    return (
      <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200/80">
        {badge}
      </span>
    )
  }

  return (
    <>
      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-lg shadow-md shadow-emerald-200">
            ⚙️
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">
              {user?.name || 'Administrator'}
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600">
              CareWell Control
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-600 transition hover:bg-slate-100"
        >
          ☰
        </button>
      </header>

      {/* Mobile nav drawer */}
      {mobileMenuOpen && (
        <div className="border-b border-slate-200 bg-white px-3 py-3 lg:hidden">
          <nav className="flex flex-col gap-1">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id)
                  setMobileMenuOpen(false)
                }}
                className={`flex items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${
                  tab === item.id
                    ? 'bg-emerald-50 text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{item.label}</span>
                {renderBadge(item.badge)}
              </button>
            ))}
            <div className="my-2 border-t border-slate-100" />
            <button
              type="button"
              onClick={onNavigateHome}
              className="rounded-xl px-4 py-2.5 text-left text-sm font-medium text-slate-500 hover:bg-slate-50"
            >
              ← CareWell Website
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-xl px-4 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              🚪 Sign Out
            </button>
          </nav>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="fixed left-0 top-0 z-20 hidden h-screen w-64 flex-col border-r border-slate-200/80 bg-white lg:flex">
        <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-6">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-lg shadow-lg shadow-emerald-200/60">
            ⚙️
          </div>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold tracking-tight text-slate-900">
              {user?.name || 'Admin'}
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600">
              Control Center
            </div>
          </div>
        </div>

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Navigation
          </p>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`group flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-all ${
                tab === item.id
                  ? 'bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900 shadow-sm ring-1 ring-emerald-100'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full transition ${
                  tab === item.id
                    ? 'bg-emerald-500'
                    : 'bg-transparent group-hover:bg-slate-300'
                }`}
              />
              <span className="truncate">{item.label}</span>
              {renderBadge(item.badge)}
            </button>
          ))}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-slate-100 px-3 py-4">
          <button
            type="button"
            onClick={onNavigateHome}
            className="flex w-full items-center rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
          >
            ← Public Website
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50"
          >
            🚪 Sign Out
          </button>
        </div>
      </aside>
    </>
  )
}