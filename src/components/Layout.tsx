import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { FICTIONAL, NOT_AFFILIATED } from './Disclaimer'
import { useApplyTheme } from './useTheme'
import { HelpOverlay, useHelpOverlay } from './HelpOverlay'

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/exam', label: 'Exam' },
  { to: '/practice', label: 'Practice' },
  { to: '/trainers', label: 'Trainers' },
  { to: '/learn', label: 'Learn' },
  { to: '/progress', label: 'Progress' },
  { to: '/settings', label: 'Settings' },
]

export function Layout() {
  useApplyTheme()
  const help = useHelpOverlay()
  const loc = useLocation()
  const fullBleed = loc.pathname.startsWith('/exam/run') || loc.pathname.startsWith('/practice/run')
  const [menu, setMenu] = useState(false)
  useEffect(() => setMenu(false), [loc.pathname])
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `block whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${
      isActive
        ? 'bg-accent-50 text-accent-800 dark:bg-accent-800/30 dark:text-accent-100'
        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
    }`
  return (
    <div className="flex min-h-full flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 btn-primary"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div
          className={`mx-auto flex items-center gap-4 px-4 py-2 ${fullBleed ? '' : 'max-w-6xl'}`}
        >
          <NavLink
            to="/"
            className="flex items-center gap-2 font-bold text-slate-900 dark:text-white"
          >
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="6" className="fill-accent-700" />
              <path
                d="M8 9h16M8 15h16M8 21h10"
                stroke="#fff"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            <span>Intake Typing Trainer</span>
          </NavLink>
          <nav aria-label="Main" className="hidden flex-1 lg:block">
            <ul className="flex gap-1">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} end={n.end} className={linkClass}>
                    {n.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <span className="flex-1 lg:hidden" />
          <button
            type="button"
            className="btn-ghost px-2.5 lg:hidden"
            aria-expanded={menu}
            aria-controls="mobile-nav"
            onClick={() => setMenu((m) => !m)}
          >
            {menu ? 'Close' : 'Menu'}
          </button>
          <button
            type="button"
            className="btn-ghost px-2.5"
            onClick={() => help.setOpen(true)}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (Alt+/)"
          >
            <span aria-hidden="true" className="kbd">
              ?
            </span>
          </button>
        </div>
        {menu && (
          <nav
            id="mobile-nav"
            aria-label="Main"
            className="border-t border-slate-200 px-4 py-2 lg:hidden dark:border-slate-800"
          >
            <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} end={n.end} className={linkClass}>
                    {n.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>
      <main id="main" className="flex-1 min-h-0">
        <Outlet />
      </main>
      {!fullBleed && (
        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p>{FICTIONAL} Progress is saved only in this browser.</p>
          <p className="mt-1">{NOT_AFFILIATED}</p>
        </footer>
      )}
      <HelpOverlay open={help.open} onClose={() => help.setOpen(false)} />
    </div>
  )
}
