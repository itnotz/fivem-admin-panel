/** Shared display formatters. */

/** $1,234,567 — compact currency, no decimals by default. */
export function money(n, { sign = false } = {}) {
  const v = Number(n || 0)
  const s = '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (sign && v > 0) return '+' + s
  if (v < 0) return '-' + s
  return s
}

/** 1,234 — grouped integer. */
export function num(n) {
  return Number(n || 0).toLocaleString('en-US')
}

/** "12 Mar 2025, 3:45 pm" */
export function dateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (isNaN(d)) return '—'
  return d.toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  })
}

/** "12 Mar 2025" */
export function dateOnly(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (isNaN(d)) return '—'
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** "just now" · "5m ago" · "3h ago" · "2d ago" · falls back to date. */
export function relativeTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (isNaN(d)) return '—'
  const secs = Math.floor((Date.now() - d.getTime()) / 1000)
  if (secs < 0) return dateOnly(value)
  if (secs < 45) return 'just now'
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return dateOnly(value)
}

/** Minutes → "1h 23m" / "45m" / "2d 3h". */
export function duration(minutes) {
  const m = Number(minutes || 0)
  if (m < 1) return '<1m'
  if (m < 60) return `${Math.round(m)}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ${Math.round(m % 60)}m`
  const d = Math.floor(h / 24)
  return `${d}d ${h % 24}h`
}

/** First-letters avatar text from a name. */
export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** Pretty-print a role key: senior_moderator → "Senior Moderator". */
export function titleCase(s = '') {
  return String(s).replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Shorten a long identifier for display (keep prefix + tail). */
export function shortId(id = '', tail = 6) {
  const s = String(id)
  if (s.length <= 18) return s
  const colon = s.indexOf(':')
  const prefix = colon > -1 ? s.slice(0, colon + 1) : ''
  return `${prefix}…${s.slice(-tail)}`
}
