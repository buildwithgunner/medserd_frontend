import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

const navLinks = [
  { label: 'Home',     path: '/' },
  { label: 'Services', path: '/services' },
  { label: 'Doctors',  path: '/doctors' },
  { label: 'About Us', path: '/about' },
  { label: 'Contact',  path: '/contact' },
]

export default function Navbar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  /* Close drawer on route change */
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  /* Shadow on scroll */
  useEffect(() => {
    const handle = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', handle)
    return () => window.removeEventListener('scroll', handle)
  }, [])

  const handleSignOut = () => {
    logout()
    navigate('/', { replace: true })
  }

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path)

  return (
    <>
      <header
        className={`sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-cw-border transition-all duration-200 ${
          scrolled ? 'shadow-sm' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">

            {/* ── Brand Logo ── */}
            <Link to="/" className="flex items-center gap-3 group" onClick={() => setMenuOpen(false)}>
              <div className="w-10 h-10 rounded-xl bg-cw-primary flex items-center justify-center text-white shadow-sm transition-transform group-hover:scale-105">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  <path d="M12 5v14" /><path d="M5 12h14" />
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-extrabold tracking-tight text-cw-heading">
                  Care<span className="text-cw-primary">Well</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-cw-muted -mt-0.5">
                  HomeVisit Health
                </span>
              </div>
            </Link>

            {/* ── Desktop Navigation Links ── */}
            <nav className="hidden md:flex items-center gap-8">
              {navLinks.map(({ label, path }) => {
                const active = isActive(path)
                return (
                  <Link
                    key={path}
                    to={path}
                    className={`text-sm font-semibold transition-colors duration-150 relative py-1 ${
                      active
                        ? 'text-cw-primary'
                        : 'text-cw-muted hover:text-cw-heading'
                    }`}
                  >
                    {label}
                    {active && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-cw-primary rounded-full" />
                    )}
                  </Link>
                )
              })}
            </nav>

            {/* ── Desktop Right Actions ── */}
            <div className="hidden md:flex items-center gap-3">
              {user ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 pl-2">
                    <span className="w-8 h-8 rounded-full bg-cw-primary-light text-cw-dark-green font-bold text-xs flex items-center justify-center">
                      {user.name?.[0]?.toUpperCase() || 'U'}
                    </span>
                    <span className="text-xs font-semibold text-cw-heading max-w-[120px] truncate">
                      {user.name?.split(' ')[0]}
                    </span>
                  </div>
                  <Link
                    to={`/${user.role}/dashboard`}
                    className="inline-flex items-center justify-center px-4 py-2 rounded-full text-xs font-bold bg-emerald-600 !text-white hover:bg-emerald-700 shadow-sm transition"
                  >
                    My Dashboard →
                  </Link>
                  <button
                    onClick={handleSignOut}
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded-full text-xs font-semibold border border-cw-border bg-white text-cw-muted hover:text-red-600 hover:border-red-200 transition"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5">
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center px-4 py-2 rounded-full text-xs font-bold text-slate-700 hover:text-emerald-600 transition"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center px-4 py-2 rounded-full text-xs font-bold bg-emerald-700 !text-white hover:bg-emerald-600 shadow-sm transition"
                  >
                    Book Appointment 📅
                  </Link>
                </div>
              )}
            </div>

            {/* ── Mobile Hamburger Button ── */}
            <div className="flex md:hidden items-center gap-2">
              {user && (
                <Link
                  to={`/${user.role}/dashboard`}
                  className="px-3 py-1.5 rounded-full text-xs font-bold bg-cw-primary-light text-cw-dark-green"
                >
                  Dashboard
                </Link>
              )}
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="p-2 rounded-xl border border-cw-border text-cw-heading hover:bg-cw-bg-soft transition"
                aria-label="Toggle navigation menu"
                aria-expanded={menuOpen}
              >
                <div className="w-5 h-4 flex flex-col justify-between">
                  <span className={`block h-0.5 w-full bg-current transform transition duration-200 ${menuOpen ? 'rotate-45 translate-y-1.5' : ''}`} />
                  <span className={`block h-0.5 w-full bg-current transition duration-200 ${menuOpen ? 'opacity-0' : ''}`} />
                  <span className={`block h-0.5 w-full bg-current transform transition duration-200 ${menuOpen ? '-rotate-45 -translate-y-2' : ''}`} />
                </div>
              </button>
            </div>

          </div>
        </div>

        {/* ── Mobile Dropdown Drawer ── */}
        {menuOpen && (
          <div className="md:hidden border-t border-cw-border bg-white px-5 py-6 space-y-4 shadow-xl">
            <nav className="flex flex-col space-y-1">
              {navLinks.map(({ label, path }) => {
                const active = isActive(path)
                return (
                  <Link
                    key={path}
                    to={path}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                      active
                        ? 'bg-cw-primary-light text-cw-dark-green font-bold'
                        : 'text-cw-body hover:bg-cw-bg-soft hover:text-cw-heading'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="text-cw-muted text-xs">›</span>
                  </Link>
                )
              })}
            </nav>

            <div className="pt-3 border-t border-cw-border">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-cw-bg-soft">
                    <span className="w-9 h-9 rounded-full bg-cw-primary-light text-cw-dark-green font-bold text-sm flex items-center justify-center">
                      {user.name?.[0]?.toUpperCase() || 'U'}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-cw-heading truncate">{user.name}</div>
                      <div className="text-xs text-cw-muted capitalize">{user.role} Account</div>
                    </div>
                  </div>
                  <Link
                    to={`/${user.role}/dashboard`}
                    onClick={() => setMenuOpen(false)}
                    className="block w-full text-center px-4 py-2.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-sm"
                  >
                    Enter My Dashboard →
                  </Link>
                  <button
                    onClick={() => { setMenuOpen(false); handleSignOut(); }}
                    className="block w-full text-center px-4 py-2 rounded-full text-sm font-semibold border border-cw-border text-cw-muted hover:text-red-600"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-center px-4 py-2.5 rounded-full text-sm font-bold border border-cw-border text-cw-heading hover:bg-cw-bg-soft"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-center px-4 py-2.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-sm"
                  >
                    Register 📅
                  </Link>
                </div>
              )}
            </div>

            <div className="pt-2 text-center text-xs text-cw-muted">
              📞 Questions? Call us at <a href="tel:+15552469630" className="text-cw-primary font-bold">+1 (555) 246-9630</a>
            </div>
          </div>
        )}
      </header>

      {/* Backdrop overlay for mobile menu */}
      {menuOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-30 md:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}
    </>
  )
}
