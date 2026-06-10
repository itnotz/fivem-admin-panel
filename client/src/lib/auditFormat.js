/** Audit-log formatting helpers — ports the logic from the old Logs.vue. */

const FIELD_LABELS = {
  firstname: 'First Name', lastname: 'Last Name', dateofbirth: 'Date of Birth',
  gender: 'Gender', nationality: 'Nationality', height: 'Height',
  job: 'Job', job_grade: 'Job Grade', job_label: 'Job Title',
  cash: 'Cash', bank: 'Bank', dirty_money: 'Dirty Money', crypto: 'Crypto',
  model: 'Vehicle Model', plate: 'Plate', garage: 'Garage', fuel: 'Fuel Level',
  engine: 'Engine Health', body: 'Body Health', color1: 'Primary Colour',
  color2: 'Secondary Colour', nickname: 'Nickname', label: 'Label',
  amount: 'Amount', status: 'Status', paid: 'Paid', paid_at: 'Paid At',
  target_type: 'Target Type', target: 'Target', sender: 'Sender',
  recipient: 'Recipient', summary: 'Summary', identifier: 'Identifier',
  owner: 'Owner', name: 'Inventory Name', items: 'Items',
  disabled: 'Disabled', group: 'Group', role: 'Role',
  username: 'Username', password: 'Password',
  mods: 'Modifications', extras: 'Extras', search: 'Search Query',
}
export const fieldLabel = (k) => FIELD_LABELS[k] || String(k).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

/** Derive a type bucket from the action verb. */
export function logType(log) {
  const a = (log.action || '').toLowerCase()
  if (a.includes('failed') || a.includes('error')) return 'failed'
  if (a.startsWith('deleted') || a.startsWith('removed')) return 'delete'
  if (a.startsWith('edited') || a.startsWith('toggled') || a.startsWith('changed')) return 'edit'
  if (a.startsWith('created') || a.startsWith('added')) return 'create'
  if (a.includes('login')) return 'login'
  if (a.startsWith('viewed') || a.startsWith('searched')) return 'view'
  return 'info'
}
const TYPE_LABEL = { edit: 'Edit', create: 'Create', delete: 'Delete', failed: 'Failed', login: 'Login', view: 'View', info: 'Info' }
export const logTypeLabel = (log) => TYPE_LABEL[logType(log)] || 'Info'

/** Map a type to a Badge/stripe tone. */
export const TYPE_TONE = { edit: 'accent', create: 'success', delete: 'danger', failed: 'danger', login: 'neutral', view: 'neutral', info: 'neutral' }

const parsed = (log) => { try { return JSON.parse(log.details) } catch { return null } }

export function getDiff(log) {
  const d = parsed(log)
  if (!d?.before || !d?.after) return null
  const skip = new Set(['success', 'newPlate', 'password'])
  const keys = [...new Set([...Object.keys(d.before), ...Object.keys(d.after)])].filter((k) => !skip.has(k))
  return keys.map((k) => ({
    key: k, label: fieldLabel(k), before: d.before[k], after: d.after[k],
    changed: JSON.stringify(d.before[k]) !== JSON.stringify(d.after[k]),
  }))
}
export function getChangedFields(log) {
  const diff = getDiff(log)
  return diff ? diff.filter((r) => r.changed).map((r) => r.label) : []
}
export function getBody(log) {
  const d = parsed(log)
  if (!d) return null
  const body = d.after || d.before || d.body
  if (!body || typeof body !== 'object') return null
  const out = Object.fromEntries(Object.entries(body).filter(([k]) => !['success', 'password'].includes(k)))
  return Object.keys(out).length ? out : null
}
export function getQuery(log) {
  const d = parsed(log)
  if (!d?.query) return null
  const q = { ...d.query }
  delete q.page; delete q.limit
  return Object.keys(q).length ? q : null
}
export function fmtVal(val) {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'boolean') return val ? 'Yes' : 'No'
  const s = typeof val === 'object' ? JSON.stringify(val) : String(val)
  return s.length > 120 ? s.slice(0, 118) + '…' : s
}
