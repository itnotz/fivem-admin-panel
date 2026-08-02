import {
  LayoutDashboard, Users, Shirt, Flag, Car, BookOpen, Gem, Crown,
  Smartphone, Phone, MessageSquare, Lock, Bird, Camera, Package,
  Briefcase, Wallet, Home, CreditCard, ScanSearch, FileText, Database,
  SquareTerminal, Settings, ShieldCheck, Bell, ScrollText, Search, Gavel,
  ScanFace, ClipboardList,
} from 'lucide-react'

/**
 * Single source of truth for navigation. The Dock, ⌘K palette, route guards,
 * the placeholder router and the TopBar page-name all derive from this list.
 * Ports: main.js routes + ALL_PAGES_ORDER/PAGE_PATHS, Sidebar.vue SECTIONS_DEF
 * + SUB_NAV + icons, Topbar.vue PAGE_NAMES.
 *
 * Fields:
 *  - key:    stable id
 *  - path:   route path
 *  - label:  display name
 *  - desc:   one-line subtitle
 *  - icon:   lucide component
 *  - page:   permission key (null = ungated; always visible)
 *  - section: nav group (top-level only)
 *  - parent: page key of the owning top-level entry (sub-pages only)
 *  - dock:   pinned in the dock
 *  - built:  has a real React page (else → RebuildPlaceholder)
 *  - keywords: extra fuzzy-search terms for the palette
 */
export const DESTINATIONS = [
  // ── Overview ──
  { key: 'dashboard', path: '/dashboard', label: 'Dashboard', desc: 'Platform overview', icon: LayoutDashboard, page: null, section: 'Overview', dock: true, built: true, keywords: 'home overview stats' },

  // ── Players & Entities ──
  { key: 'players', path: '/players', label: 'Characters', desc: 'All registered characters', icon: Users, page: 'players', section: 'Players & Entities', dock: true, built: true, keywords: 'players users people' },
  { key: 'player-outfits', path: '/players/outfits', label: 'Player Outfits', desc: 'Saved outfits', icon: Shirt, page: 'players', parent: 'players', built: true, keywords: 'clothing wardrobe' },
  // Activity Log groups under the Reporting section (sidebar/⌘K), but is placed
  // here so it sits right after Characters in the dock (dock order = array order).
  { key: 'activity', path: '/activity', label: 'Activity Log', desc: 'Unified event feed', icon: Search, page: 'activity', section: 'Reporting', dock: true, built: true, keywords: 'logs events search history moderation economy jobs staff timeline feed' },
  // Sanctions lives in the Operations section but is placed here so it sits
  // beside Activity Log in the dock (dock order = array order).
  { key: 'sanctions', path: '/sanctions', label: 'Sanctions', desc: 'Bans, warnings & discipline', icon: Gavel, page: 'sanctions', section: 'Operations', dock: true, built: true, keywords: 'bans warnings kicks mutes punishments discipline moderation duration issued' },
  { key: 'flagged', path: '/flagged', label: 'Flagged Players', desc: 'Requires attention', icon: Flag, page: 'flagged', section: 'Players & Entities', dock: false, built: true, keywords: 'bans softban warnings' },
  { key: 'vehicles', path: '/vehicles', label: 'Owned Vehicles', desc: 'Vehicle registry', icon: Car, page: 'vehicles', section: 'Players & Entities', dock: true, built: true, keywords: 'cars plates garage' },
  { key: 'vehicle-catalog', path: '/vehicle-catalog', label: 'Vehicle Catalog', desc: 'Browse all models', icon: BookOpen, page: 'vehicle-catalog', section: 'Players & Entities', dock: false, built: true, keywords: 'models shop dealership' },
  { key: 'gold-dealership', path: '/vehicle-catalog/gold-dealership', label: 'Gold Dealership', desc: 'Gold tier vehicles', icon: Gem, page: 'vehicle-catalog', parent: 'vehicle-catalog', built: true },
  { key: 'platinum-dealership', path: '/vehicle-catalog/platinum-dealership', label: 'Platinum Dealership', desc: 'Platinum tier vehicles', icon: Crown, page: 'vehicle-catalog', parent: 'vehicle-catalog', built: true },
  { key: 'phones', path: '/phones', label: 'Phones', desc: 'Device records', icon: Smartphone, page: 'phones', section: 'Players & Entities', dock: true, built: true, keywords: 'mobile numbers' },
  { key: 'phone-calls', path: '/phones/calls', label: 'Phone Calls', desc: 'Call logs', icon: Phone, page: 'phones', parent: 'phones', built: true },
  { key: 'phone-messages', path: '/phones/messages', label: 'Messages', desc: 'SMS records', icon: MessageSquare, page: 'phones', parent: 'phones', built: true },
  { key: 'phone-darkchat', path: '/phones/darkchat', label: 'Darkchat', desc: 'Encrypted chat', icon: Lock, page: 'phones', parent: 'phones', built: true },
  { key: 'phone-twitter', path: '/phones/twitter', label: 'Birdy', desc: 'Twitter clone', icon: Bird, page: 'phones', parent: 'phones', built: true },
  { key: 'phone-instagram', path: '/phones/instagram', label: 'Instapic', desc: 'Instagram clone', icon: Camera, page: 'phones', parent: 'phones', built: true },
  { key: 'inventory', path: '/inventory', label: 'Inventory', desc: 'Item database', icon: Package, page: 'inventory', section: 'Players & Entities', dock: true, built: true, keywords: 'items stash' },

  // ── World & Economy ──
  { key: 'jobs', path: '/jobs', label: 'Jobs', desc: 'Job registry', icon: Briefcase, page: 'jobs', section: 'World & Economy', dock: false, built: true, keywords: 'employment grades' },
  { key: 'addon-accounts', path: '/jobs/addon-accounts', label: 'Addon Accounts', desc: 'Society accounts', icon: Wallet, page: 'jobs', parent: 'jobs', built: true },
  { key: 'housing', path: '/housing', label: 'Housing', desc: 'Property records', icon: Home, page: 'housing', section: 'World & Economy', dock: false, built: true, keywords: 'houses property real estate' },
  { key: 'billing', path: '/billing', label: 'Billing', desc: 'Finance & invoices', icon: CreditCard, page: 'billing', section: 'World & Economy', dock: false, built: true, keywords: 'invoices payments money' },
  { key: 'content-audit', path: '/content-audit', label: 'Content Audit', desc: 'Integrity overview', icon: ScanSearch, page: 'content-audit', section: 'World & Economy', dock: false, built: true, keywords: 'search scan integrity' },

  // ── Reporting ──
  // Read-only reporting surfaces. Activity Log also belongs to this section but
  // is declared earlier for dock ordering.
  { key: 'dossier', path: '/dossier', label: 'Player Dossier', desc: 'Full investigation report', icon: ScanFace, page: 'dossier', section: 'Reporting', dock: true, built: true, keywords: 'investigation report alt account linked shared ip evasion licence history background check' },
  { key: 'staff-report', path: '/staff-report', label: 'Staff Report', desc: 'Team accountability', icon: ClipboardList, page: 'staff-report', section: 'Reporting', dock: false, built: true, keywords: 'staff performance accountability activity sanctions response time leaderboard inactive export csv' },

  // ── Operations ──
  { key: 'reports', path: '/reports', label: 'Reports', desc: 'Player reports', icon: FileText, page: 'reports', section: 'Operations', dock: false, built: true, keywords: 'tickets support' },
  { key: 'sql-browser', path: '/sql-browser', label: 'SQL Browser', desc: 'Database tables', icon: Database, page: 'sql-browser', section: 'Operations', dock: false, built: true, keywords: 'tables rows database' },
  { key: 'query-runner', path: '/query-runner', label: 'Query Runner', desc: 'Run SQL queries', icon: SquareTerminal, page: 'query-runner', section: 'Operations', dock: false, built: true, keywords: 'sql console execute' },

  // ── Administration ──
  { key: 'settings', path: '/settings', label: 'Settings', desc: 'System configuration', icon: Settings, page: null, section: 'Administration', dock: true, built: true, keywords: 'preferences theme account' },
  { key: 'access-control', path: '/access-control', label: 'Access Control', desc: 'Staff & permissions', icon: ShieldCheck, page: 'access-control', section: 'Administration', dock: true, built: true, keywords: 'staff roles permissions sessions invites' },
  { key: 'notifications', path: '/notifications', label: 'Notifications', desc: 'System alerts', icon: Bell, page: 'notifications', section: 'Administration', dock: false, built: true, keywords: 'alerts announcements' },
  { key: 'logs', path: '/logs', label: 'Audit Logs', desc: 'Staff & system changes', icon: ScrollText, page: 'logs', section: 'Administration', dock: false, built: true, keywords: 'audit history changes' },
]

/** Redirect-only aliases (path → target). Ports main.js redirects. */
export const REDIRECTS = {
  '/': '/dashboard',
  '/staff': '/access-control',
  '/permissions': '/access-control',
  '/audit': '/logs',
}

/** Order used to pick a role's first allowed landing page. Ports main.js. */
export const ALL_PAGES_ORDER = [
  'players', 'flagged', 'sanctions', 'vehicles', 'vehicle-catalog', 'phones',
  'inventory', 'jobs', 'housing', 'billing', 'content-audit', 'reports',
  'activity', 'dossier', 'staff-report', 'access-control',
  'notifications', 'logs', 'sql-browser', 'query-runner',
]

/** page key → landing path. Ports main.js PAGE_PATHS. */
export const PAGE_PATHS = Object.fromEntries(
  DESTINATIONS.filter((d) => d.page && d.section).map((d) => [d.page, d.path])
)

const SECTION_ORDER = ['Overview', 'Players & Entities', 'World & Economy', 'Reporting', 'Operations', 'Administration']

/** Top-level entries (those with a section), grouped + ordered. */
export function sectionedNav() {
  const groups = SECTION_ORDER.map((name) => ({
    name,
    items: DESTINATIONS.filter((d) => d.section === name),
  }))
  return groups.filter((g) => g.items.length)
}

/** Sub-pages of a given parent page key. */
export function childrenOf(parentKey) {
  return DESTINATIONS.filter((d) => d.parent === parentKey)
}

/** Is a destination visible to a role definition? Ports Sidebar.vue predicate. */
export function visibleToRole(dest, roleDef) {
  if (!dest.page) return true            // ungated (dashboard, settings)
  if (!roleDef) return false
  return !!roleDef.locked || (roleDef.pages || []).includes(dest.page)
}

/** First landing path a role is allowed to see. Ports main.js logic. */
export function firstAllowedPath(roleDef) {
  if (!roleDef) return '/login'
  if (roleDef.locked) return '/players'
  const firstPage = ALL_PAGES_ORDER.find((p) => (roleDef.pages || []).includes(p))
  return firstPage ? PAGE_PATHS[firstPage] : '/login'
}

/** Friendly page name for a path (TopBar). Ports Topbar.vue PAGE_NAMES. */
export function pageNameForPath(path) {
  const exact = DESTINATIONS.find((d) => d.path === path)
  if (exact) return exact.label
  if (/^\/players\/[^/]+$/.test(path)) return 'Player Profile'
  if (/^\/dossier\/[^/]+$/.test(path)) return 'Player Dossier'
  return 'Dashboard'
}

/** Active-route test that also lights the parent for sub-routes. */
export function isActivePath(destPath, currentPath) {
  return currentPath === destPath || (destPath !== '/' && currentPath.startsWith(destPath + '/'))
}
