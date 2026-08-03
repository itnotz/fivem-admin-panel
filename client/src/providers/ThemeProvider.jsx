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

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const initial = readSettings()
  const [theme, setThemeState] = useState(initial.theme || 'system')
  const [accent, setAccentState] = useState(initial.accentColor || 'blue')
  const [resolved, setResolved] = useState(() => resolveTheme(initial.theme || 'system'))

  // Apply on mount + whenever theme/accent change.
  useEffect(() => { applyTheme(theme); setResolved(resolveTheme(theme)) }, [theme])
  useEffect(() => { applyAccent(accent) }, [accent])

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

  const value = useMemo(
    () => ({ theme, accent, resolvedTheme: resolved, setTheme, setAccent }),
    [theme, accent, resolved, setTheme, setAccent]
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
