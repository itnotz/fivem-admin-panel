/**
 * Guided tour definitions.
 *
 * Each tour is a list of Joyride steps. `target` is a CSS selector — prefer the
 * `data-tour` attributes added around the app over class names, which change.
 *
 * A step is skipped automatically if its target isn't on the page, so tours
 * degrade gracefully when a role can't see a given control.
 *
 * Keys map to a route path (or 'welcome' for the first-run shell tour).
 */

export const TOURS = {
  // ── First run: how the shell works ──────────────────────────────────────
  welcome: {
    label: 'Welcome tour',
    steps: [
      {
        target: 'body',
        placement: 'center',
        title: 'Welcome to the panel',
        content:
          'A quick look at how to get around. You can leave at any point, and replay this from the help icon in the top bar.',
        disableBeacon: true,
      },
      {
        target: '[data-tour="global-search"]',
        title: 'Search anything',
        content:
          'Find characters, vehicles and pages from one box. Ctrl+K (or ⌘K) opens it from anywhere — it is the fastest way to jump to a player.',
      },
      {
        target: '[data-tour="dock"]',
        title: 'Navigation dock',
        content:
          'Your pinned pages live here. What you see depends on your role — anything you lack permission for is hidden rather than disabled.',
      },
      {
        target: '[data-tour="notifications"]',
        title: 'Staff notifications',
        content: 'Announcements for the staff team. Unread items show a badge here.',
      },
      {
        target: '[data-tour="theme"]',
        title: 'Light and dark',
        content: 'Switch themes. Your choice is remembered on this device.',
      },
      {
        target: '[data-tour="user-menu"]',
        title: 'Your account',
        content:
          'Change your password and sign out here. Every action you take in the panel is recorded to the audit log against this account.',
      },
    ],
  },

  // ── Dashboard ───────────────────────────────────────────────────────────
  '/dashboard': {
    label: 'Dashboard tour',
    steps: [
      {
        target: 'body',
        placement: 'center',
        title: 'Dashboard',
        content: 'The at-a-glance view of the server: population, economy and anything needing attention.',
        disableBeacon: true,
      },
      {
        target: '[data-tour="stat-cards"]',
        title: 'Headline numbers',
        content:
          'Live counts pulled straight from the game database — characters, vehicles, properties and recent activity.',
      },
    ],
  },

  // ── Characters ──────────────────────────────────────────────────────────
  '/players': {
    label: 'Characters tour',
    steps: [
      {
        target: 'body',
        placement: 'center',
        title: 'Characters',
        content:
          'Every character on the server. This is usually where an investigation starts.',
        disableBeacon: true,
      },
      {
        target: '[data-tour="page-search"]',
        title: 'Find a character',
        content:
          'Search by name or identifier. Partial matches work, so half a surname is enough.',
      },
      {
        target: '[data-tour="data-table"]',
        title: 'The roster',
        content:
          'Click any row to open that character in full — money, job, inventory, vehicles, properties and sanction history.',
      },
    ],
  },

  // ── Sanctions ───────────────────────────────────────────────────────────
  '/sanctions': {
    label: 'Sanctions tour',
    steps: [
      {
        target: 'body',
        placement: 'center',
        title: 'Sanctions',
        content:
          'Bans, warnings, kicks and verbals across the server, with who issued them and when they expire.',
        disableBeacon: true,
      },
      {
        target: '[data-tour="stat-cards"]',
        title: 'Current state',
        content:
          'Active bans and warnings at a glance, plus anything expiring in the next 24 hours so nothing lapses unnoticed.',
      },
      {
        target: '[data-tour="data-table"]',
        title: 'The record',
        content:
          'Edit a sanction to correct its reason or duration, or revoke one to lift it early. Both are written to the audit log.',
      },
    ],
  },

  // ── SQL Browser ─────────────────────────────────────────────────────────
  '/sql-browser': {
    label: 'SQL Browser tour',
    steps: [
      {
        target: 'body',
        placement: 'center',
        title: 'SQL Browser',
        content:
          'Direct access to the database tables. Powerful, and permission-gated for that reason — changes here bypass the game entirely.',
        disableBeacon: true,
      },
    ],
  },
}

/** Tour for a route, falling back to nothing if the page has none. */
export function tourForPath(pathname) {
  return TOURS[pathname] || null
}

export const WELCOME_TOUR = 'welcome'
