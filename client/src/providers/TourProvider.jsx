import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
// v3 exports Joyride by name; there is no default export
import { Joyride, STATUS, EVENTS } from 'react-joyride'
import { TOURS, tourForPath, WELCOME_TOUR } from '../lib/tours.js'
import { useAuth } from './AuthProvider.jsx'

const TourContext = createContext(null)
export const useTour = () => useContext(TourContext)

/**
 * Master switch for guided tours.
 *
 * Turned off: the auto-run interrupted people on first visit to every page,
 * and the per-browser localStorage flag was not a real off switch — a new
 * signin got the tours again regardless.
 *
 * Everything is left in place rather than deleted: the step definitions in
 * lib/tours.js and the data-tour anchors dotted through the components still
 * work. Flip this back to true to bring it all back.
 */
export const TOURS_ENABLED = false

const SEEN_KEY = 'panel.tours.seen'
const ENABLED_KEY = 'panel.tours.enabled'

function readSeen() {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}')
  } catch {
    return {}
  }
}

function markSeen(key) {
  const seen = readSeen()
  seen[key] = new Date().toISOString()
  localStorage.setItem(SEEN_KEY, JSON.stringify(seen))
}

export function TourProvider({ children }) {
  const { pathname } = useLocation()
  const auth = useAuth?.() || {}
  const signedIn = !!auth?.user

  const [tourKey, setTourKey] = useState(null)
  const [running, setRunning] = useState(false)

  // The stored preference only matters while tours are switched on at all.
  const [enabled, setEnabled] = useState(
    () => TOURS_ENABLED && localStorage.getItem(ENABLED_KEY) !== 'false'
  )

  const steps = useMemo(() => (tourKey && TOURS[tourKey]?.steps) || [], [tourKey])

  const start = useCallback((key) => {
    if (!TOURS_ENABLED) return false
    const resolved = key || pathname
    if (!TOURS[resolved]) return false
    setTourKey(resolved)
    // Recorded on start rather than on finish: a tour the user abandons
    // half-way has still been offered, and shouldn't reappear every visit.
    // Replaying is always available from the help icon.
    markSeen(resolved)
    // let the page paint before Joyride measures targets
    setTimeout(() => setRunning(true), 150)
    return true
  }, [pathname])

  const stop = useCallback(() => {
    setRunning(false)
    setTourKey(null)
  }, [])

  const setEnabledPersisted = useCallback((value) => {
    setEnabled(value)
    localStorage.setItem(ENABLED_KEY, value ? 'true' : 'false')
  }, [])

  const resetAll = useCallback(() => {
    localStorage.removeItem(SEEN_KEY)
  }, [])

  // Auto-run: the welcome tour once, then each page's tour the first time it's
  // visited. Never interrupts on the login screen.
  useEffect(() => {
    if (!enabled || !signedIn || running) return

    const seen = readSeen()
    const timer = setTimeout(() => {
      if (!seen[WELCOME_TOUR]) {
        start(WELCOME_TOUR)
      } else if (tourForPath(pathname) && !seen[pathname]) {
        start(pathname)
      }
    }, 700)

    return () => clearTimeout(timer)
  }, [pathname, enabled, signedIn, running, start])

  const handleCallback = useCallback((data) => {
    const { status, type } = data

    if (status === STATUS.FINISHED || status === STATUS.SKIPPED) {
      if (tourKey) markSeen(tourKey)
      stop()
      return
    }

    // closing early still counts as seen, so it doesn't nag on every visit
    if (type === EVENTS.TOUR_END && tourKey) {
      markSeen(tourKey)
      stop()
    }
  }, [tourKey, stop])

  const value = useMemo(() => ({
    start,
    stop,
    running,
    enabled,
    setEnabled: setEnabledPersisted,
    resetAll,
    hasTourForPath: (p) => TOURS_ENABLED && !!tourForPath(p || pathname),
    currentLabel: tourKey ? TOURS[tourKey]?.label : null,
  }), [start, stop, running, enabled, setEnabledPersisted, resetAll, pathname, tourKey])

  // With tours off, skip Joyride entirely rather than mounting it with an
  // empty step list — nothing then listens for scroll or measures the DOM.
  if (!TOURS_ENABLED) {
    return <TourContext.Provider value={value}>{children}</TourContext.Provider>
  }

  return (
    <TourContext.Provider value={value}>
      {children}
      <Joyride
        steps={steps}
        run={running}
        continuous
        showProgress
        showSkipButton
        disableScrolling={false}
        scrollOffset={90}
        spotlightPadding={6}
        callback={handleCallback}
        locale={{ back: 'Back', close: 'Close', last: 'Done', next: 'Next', skip: 'Skip tour' }}
        floaterProps={{ disableAnimation: true }}
        styles={{
          options: {
            zIndex: 10000,
            primaryColor: 'var(--accent, #2563eb)',
            backgroundColor: 'var(--elevated, #12141a)',
            arrowColor: 'var(--elevated, #12141a)',
            textColor: 'var(--ink, #e5e7eb)',
            overlayColor: 'rgba(0, 0, 0, 0.6)',
            width: 380,
          },
          tooltip: { borderRadius: 12, padding: 18 },
          tooltipTitle: { fontSize: 15, fontWeight: 600, marginBottom: 6 },
          tooltipContent: { fontSize: 13, lineHeight: 1.55, padding: 0, opacity: 0.9 },
          buttonNext: { borderRadius: 8, fontSize: 13, fontWeight: 600, padding: '8px 16px' },
          buttonBack: { fontSize: 13, marginRight: 10, opacity: 0.75 },
          buttonSkip: { fontSize: 12.5, opacity: 0.6 },
        }}
      />
    </TourContext.Provider>
  )
}
