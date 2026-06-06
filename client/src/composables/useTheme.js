const ACCENT_DEFS = {
  blue:   { base: '#3b82f6', dim: 'rgba(59,130,246,0.15)',  hover: '#60a5fa', focus: 'rgba(59,130,246,0.30)' },
  teal:   { base: '#14b8a6', dim: 'rgba(20,184,166,0.15)',  hover: '#2dd4bf', focus: 'rgba(20,184,166,0.30)' },
  green:  { base: '#22c55e', dim: 'rgba(34,197,94,0.15)',   hover: '#4ade80', focus: 'rgba(34,197,94,0.30)'  },
  red:    { base: '#ef4444', dim: 'rgba(239,68,68,0.15)',   hover: '#f87171', focus: 'rgba(239,68,68,0.30)'  },
  amber:  { base: '#f59e0b', dim: 'rgba(245,158,11,0.15)',  hover: '#fbbf24', focus: 'rgba(245,158,11,0.30)' },
  indigo: { base: '#6366f1', dim: 'rgba(99,102,241,0.15)',  hover: '#818cf8', focus: 'rgba(99,102,241,0.30)' },
}

export const ACCENT_OPTIONS = [
  { key: 'blue',   label: 'Blue',   color: '#3b82f6' },
  { key: 'teal',   label: 'Teal',   color: '#14b8a6' },
  { key: 'green',  label: 'Green',  color: '#22c55e' },
  { key: 'red',    label: 'Red',    color: '#ef4444' },
  { key: 'amber',  label: 'Amber',  color: '#f59e0b' },
  { key: 'indigo', label: 'Indigo', color: '#6366f1' },
]

export function applyTheme(theme) {
  let resolved = theme
  if (theme === 'system') {
    resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  document.documentElement.setAttribute('data-theme', resolved || 'dark')
}

export function applyAccent(key) {
  const c = ACCENT_DEFS[key]
  if (!c) return
  const el = document.documentElement
  el.style.setProperty('--accent',       c.base)
  el.style.setProperty('--accent-dim',   c.dim)
  el.style.setProperty('--accent-hover', c.hover)
  el.style.setProperty('--accent-focus', c.focus)
}

export function initTheme() {
  try {
    const s = JSON.parse(localStorage.getItem('apollo_settings') || '{}')
    applyTheme(s.theme       || 'dark')
    applyAccent(s.accentColor || 'blue')
  } catch {
    applyTheme('dark')
    applyAccent('blue')
  }
}
