import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { TopBar } from './TopBar.jsx'
import { Dock } from './Dock.jsx'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'

export function AppShell() {
  const { pathname } = useLocation()
  const reduced = usePrefersReducedMotion()

  return (
    <div className="relative min-h-screen flex flex-col bg-canvas overflow-x-hidden">
      {/* Soft ambient wash — pure CSS, cheap */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 opacity-60"
        style={{
          background:
            'radial-gradient(60% 50% at 50% -8%, var(--accent-soft) 0%, transparent 60%),' +
            'radial-gradient(40% 40% at 100% 0%, var(--purple-soft) 0%, transparent 55%)',
        }}
      />

      <TopBar />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-6 pb-28"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      <Dock />
    </div>
  )
}
