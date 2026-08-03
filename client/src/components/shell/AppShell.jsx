import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { TopBar } from './TopBar.jsx'
import { Dock } from './Dock.jsx'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'

export function AppShell() {
  const { pathname } = useLocation()
  const reduced = usePrefersReducedMotion()

  return (
    <div className="relative isolate min-h-screen flex flex-col bg-canvas overflow-x-hidden">
      {/* Page backdrop. Panels are glass, so this is what they refract — without
          it the blur samples a flat canvas and every card composites to the same
          dull grey. Three layers, back to front: a vertical luminance ramp so a
          panel at the bottom of a page reads differently from one at the top, an
          even dot texture (visible *through* the glass, which is most of the
          effect), and a restrained brand glow at the very top. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(180deg, var(--canvas-2) 0%, var(--canvas) 58%)' }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(var(--grid-dot) 1px, transparent 1.6px)',
            backgroundSize: '24px 24px',
            maskImage: 'linear-gradient(to bottom, #000 0%, #000 90%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 90%, transparent 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-[42vh]"
          style={{ background: 'radial-gradient(60% 100% at 50% 0%, var(--accent-soft) 0%, transparent 78%)', opacity: 0.5 }}
        />
      </div>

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
