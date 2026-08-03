import { createContext, useContext, useCallback, useEffect, useMemo, useState } from 'react'

/**
 * Accent palette (kept in sync with the head script in index.html).
 *
 * `ink` is the text/glyph colour that sits ON an accent fill. It is per-accent
 * because these differ in lightness: white reads on the mid-tone blue, but the
 * lighter teal/green/amber need dark ink to stay legible on primary buttons.
 *
 * Note the green, amber and red options collide with the semantic tones used
 * throughout the panel (success / warning / danger). Blue and teal are the only
 * two that keep status colours unambiguous.
 */
const INK_DARK = '#0B1016'

export const ACCENT_DEFS = {
  blue:   { base: '#3B82F6', soft: 'rgba(59,130,246,0.16)',  hover: '#60A5FA', ring: 'rgba(59,130,246,0.40)', ink: '#FFFFFF' },
  teal:   { base: '#30B0C7', soft: 'rgba(48,176,199,0.14)',  hover: '#5AC8DA', ring: 'rgba(48,176,199,0.32)', ink: INK_DARK },
  green:  { base: '#34C759', soft: 'rgba(52,199,89,0.14)',   hover: '#4CD964', ring: 'rgba(52,199,89,0.32)',  ink: INK_DARK },
  red:    { base: '#FF453A', soft: 'rgba(255,69,58,0.14)',   hover: '#FF6961', ring: 'rgba(255,69,58,0.32)',  ink: INK_DARK },
  amber:  { base: '#FF9F0A', soft: 'rgba(255,159,10,0.14)',  hover: '#FFB340', ring: 'rgba(255,159,10,0.32)', ink: INK_DARK },
}

/**
 * Surface tone — the greys everything sits on.
 *
 * The original palette is navy-tinted: #0A0D14 has roughly double the blue of
 * the red, and that cast carries through every card and panel. That is a taste
 * call rather than a right answer, so it is a setting.
 *
 * Only the neutrals move. Ink, accent and the semantic red/amber/green are
 * shared, so switching tone never changes what a colour means.
 */
export const SURFACE_DEFS = {
  navy: {
    label: 'Navy',
    desc: 'The original. Cool blue cast through the greys.',
    dark: {
      canvas: '#0A0D14', canvas2: '#10141E', surfaceSolid: '#161B26',
      surface: 'rgba(22, 27, 38, 0.72)', elevated: 'rgba(32, 39, 54, 0.82)',
      line: 'rgba(255,255,255,0.10)', lineStrong: 'rgba(255,255,255,0.16)',
    },
  },
  slate: {
    label: 'Slate',
    desc: 'Neutral grey. No blue cast.',
    dark: {
      canvas: '#0F1113', canvas2: '#15171A', surfaceSolid: '#191B1F',
      surface: 'rgba(25, 27, 31, 0.72)', elevated: 'rgba(33, 36, 41, 0.82)',
      line: 'rgba(255,255,255,0.09)', lineStrong: 'rgba(255,255,255,0.16)',
    },
  },
  carbon: {
    label: 'Carbon',
    desc: 'Near-black with brighter panels. Highest contrast.',
    dark: {
      canvas: '#08090B', canvas2: '#0E0F12', surfaceSolid: '#16181C',
      surface: 'rgba(22, 24, 28, 0.70)', elevated: 'rgba(30, 33, 38, 0.82)',
      line: 'rgba(255,255,255,0.11)', lineStrong: 'rgba(255,255,255,0.20)',
    },
  },
}

export const SURFACE_OPTIONS = Object.entries(SURFACE_DEFS)
  .map(([key, d]) => ({ key, label: d.label, desc: d.desc, swatch: d.dark.surfaceSolid }))

export const ACCENT_OPTIONS = [
  { key: 'blue', label: 'Blue', color: '#3B82F6' },
  { key: 'teal', label: 'Teal', color: '#30B0C7' },
  { key: 'green', label: 'Green', color: '#34C759' },
  { key: 'amber', label: 'Amber', color: '#FF9F0A' },
  { key: 'red', label: 'Red', color: '#FF453A' },
]

const SETTINGS_KEY = 'apollo_settings'

function readSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') } catch { return {} }
}
function writeSettings(patch) {
  const next = { ...readSettings(), ...patch }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
  return next
}

function systemDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}
export function resolveTheme(theme) {
  return theme === 'system' ? (systemDark() ? 'dark' : 'light') : (theme || 'dark')
}
export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', resolveTheme(theme))
}
export function applyAccent(key) {
  const a = ACCENT_DEFS[key] || ACCENT_DEFS.blue
  const el = document.documentElement
  el.style.setProperty('--accent', a.base)
  el.style.setProperty('--accent-soft', a.soft)
  el.style.setProperty('--accent-hover', a.hover)
  el.style.setProperty('--accent-ring', a.ring)
  el.style.setProperty('--accent-ink', a.ink)
}

/**
 * Apply a surface tone. Light mode is left alone — the navy cast is only
 * really visible against a dark background, and the light palette already
 * reads as neutral.
 */
export function applySurface(key, resolvedTheme) {
  const el = document.documentElement
  const NEUTRALS = ['--canvas', '--canvas-2', '--surface', '--surface-solid',
    '--elevated', '--line', '--line-strong']

  if (resolvedTheme !== 'dark') {
    NEUTRALS.forEach((p) => el.style.removeProperty(p))
    return
  }
  const d = (SURFACE_DEFS[key] || SURFACE_DEFS.navy).dark
  el.style.setProperty('--canvas', d.canvas)
  el.style.setProperty('--canvas-2', d.canvas2)
  el.style.setProperty('--surface', d.surface)
  el.style.setProperty('--surface-solid', d.surfaceSolid)
  el.style.setProperty('--elevated', d.elevated)
  el.style.setProperty('--line', d.line)
  el.style.setProperty('--line-strong', d.lineStrong)
}

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const initial = readSettings()
  const [theme, setThemeState] = useState(initial.theme || 'system')
  const [accent, setAccentState] = useState(initial.accentColor || 'blue')
  const [surface, setSurfaceState] = useState(initial.surfaceTone || 'navy')
  const [resolved, setResolved] = useState(() => resolveTheme(initial.theme || 'system'))

  // Apply on mount + whenever theme/accent change.
  useEffect(() => { applyTheme(theme); setResolved(resolveTheme(theme)) }, [theme])
  useEffect(() => { applyAccent(accent) }, [accent])
  // Re-run on theme change too: the tone only applies in dark mode, so
  // switching to light has to clear it and switching back has to restore it.
  useEffect(() => { applySurface(surface, resolved) }, [surface, resolved])

  // Live-update when OS appearance flips while on 'system'.
  useEffect(() => {
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => { applyTheme('system'); setResolved(resolveTheme('system')) }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])

  const setTheme = useCallback((t) => { writeSettings({ theme: t }); setThemeState(t) }, [])
  const setAccent = useCallback((a) => { writeSettings({ accentColor: a }); setAccentState(a) }, [])
  const setSurface = useCallback((s) => { writeSettings({ surfaceTone: s }); setSurfaceState(s) }, [])

  const value = useMemo(
    () => ({ theme, accent, surface, resolvedTheme: resolved, setTheme, setAccent, setSurface }),
    [theme, accent, surface, resolved, setTheme, setAccent, setSurface]
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
