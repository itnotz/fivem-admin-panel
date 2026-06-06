/** Inventory item display helpers — shared by Vehicles + PlayerProfile. */

export const isWeapon = (item) => !!item?.name?.startsWith('weapon_')

export function formatItemName(name) {
  return (name || '').replace('weapon_', '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function formatComponent(comp) {
  return String(comp).replace(/^COMPONENT_/, '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
}

export function calcWeight(item) {
  if (!item?.weight) return '—'
  return ((item.weight * item.count) / 1000).toFixed(2) + ' kg'
}

/** durability tone: good ≥70, mid ≥30, bad < 30 */
export function durTone(val) {
  return val >= 70 ? 'neutral' : val >= 30 ? 'warning' : 'danger'
}

const KNOWN_META = ['ammo', 'serial', 'durability', 'components', 'quality']
export const hasExtraMeta = (item) => (item?.metadata ? Object.keys(item.metadata).some((k) => !KNOWN_META.includes(k)) : false)
export function extraMeta(item) {
  if (!item?.metadata) return {}
  return Object.fromEntries(Object.entries(item.metadata).filter(([k]) => !KNOWN_META.includes(k)))
}

export const itemKey = (item) => item.slot ?? item.name
