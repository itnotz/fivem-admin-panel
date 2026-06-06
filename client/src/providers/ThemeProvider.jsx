import { createContext, useContext, useCallback, useEffect, useMemo, useState } from 'react'

/** Apple-system accent palette (kept in sync with the head script in index.html). */
export const ACCENT_DEFS = {
  blue:   { base: '#0A84FF', soft: 'rgba(10,132,255,0.14)', hover: '#3B9BFF', ring: 'rgba(10,132,255,0.32)' },
  teal:   { base: '#30B0C7', soft: 'rgba(48,176,199,0.14)', hover: '#5AC8DA', ring: 'rgba(48,176,199,0.32)' },
  green:  { base: '#34C759', soft: 'rgba(52,199,89,0.14)',  hover: '#4CD964', ring: 'rgba(52,199,89,0.32)' },
  red:    { base: '#FF453A', soft: 'rgba(255,69,58,0.14)',  hover: '#FF6961', ring: 'rgba(255,69,58,0.32)' },
  amber:  { base: '#FF9F0A', soft: 'rgba(255,159,10,0.14)', hover: '#FFB340', ring: 'rgba(255,159,10,0.32)' },
  indigo: { base: '#5E5CE6', soft: 'rgba(94,92,230,0.14)',  hover: '#7D7BEC', ring: 'rgba(94,92,230,0.32)' },
  violet: { base: '#7C5CFF', soft: 'rgba(124,92,255,0.16)', hover: '#9277FF', ring: 'rgba(124,92,255,0.34)' },
}

export const ACCENT_OPTIONS = [
  { key: 'violet', label: 'Violet', color: '#7C5CFF' },
  { key: 'blue', label: 'Blue', color: '#0A84FF' },
  { key: 'teal', label: 'Teal', color: '#30B0C7' },
  { key: 'green', label: 'Green', color: '#34C759' },
  { key: 'red', label: 'Red', color: '#FF453A' },
  { key: 'amber', label: 'Amber', color: '#FF9F0A' },
  { key: 'indigo', label: 'Indigo', color: '#5E5CE6' },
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
  const a = ACCENT_DEFS[key] || ACCENT_DEFS.violet
  const el = document.documentElement
  el.style.setProperty('--accent', a.base)
  el.style.setProperty('--accent-soft', a.soft)
  el.style.setProperty('--accent-hover', a.hover)
  el.style.setProperty('--accent-ring', a.ring)
}

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const initial = readSettings()
  const [theme, setThemeState] = useState(initial.theme || 'system')
  const [accent, setAccentState] = useState(initial.accentColor || 'violet')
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
