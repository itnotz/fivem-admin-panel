/**
 * Action catalogue — the individual operations a role can be granted.
 *
 * Permissions resolve in three tiers, coarse to fine:
 *
 *   1. pages       may the role see this surface at all
 *   2. pagesWrite  may it write to that surface (coarse, all-or-nothing)
 *   3. actions     may it perform this specific operation (fine)
 *
 * A role that lists `actions` is governed by that list for every action in this
 * catalogue — the panel writes the complete set of enabled toggles, so an
 * absent key means "switched off". A role with no `actions` list falls back to
 * pagesWrite, so existing role definitions keep working untouched.
 *
 * `page` ties an action to the surface it lives on: the Access Control UI
 * groups by it, and an action is only offered for a role that can already
 * write to that page.
 *
 * `destructive` marks operations that remove data, and `sensitive` marks those
 * that are privilege-escalation adjacent or create value out of nothing. The UI
 * highlights both so they are not toggled on by accident.
 */

const ACTIONS = [
  // ── Characters ──────────────────────────────────────────────────────
  // Renaming is split from the other identity fields: changing who a character
  // *is* carries different weight to correcting their height, and staff teams
  // usually want those granted separately.
  { key: 'character.rename',       page: 'players', group: 'Characters', label: 'Change name',         desc: 'First and last name' },
  { key: 'character.details',      page: 'players', group: 'Characters', label: 'Edit details',        desc: 'Date of birth, gender, height, phone number' },
  { key: 'character.job',          page: 'players', group: 'Characters', label: 'Change job',          desc: 'Job and grade, including secondary jobs' },
  { key: 'character.address',      page: 'players', group: 'Characters', label: 'Change address',      desc: 'Assigned property address' },
  { key: 'character.inventory',    page: 'players', group: 'Characters', label: 'Edit inventory',      desc: 'Add, amend or remove carried items' },
  { key: 'character.vehicles',     page: 'players', group: 'Characters', label: 'Manage their vehicles', desc: 'Add, amend or remove vehicles owned by this character' },
  { key: 'character.transactions', page: 'players', group: 'Characters', label: 'Manage invoices',     desc: 'Create, amend or delete their bills' },
  { key: 'character.disable',      page: 'players', group: 'Characters', label: 'Disable character',   desc: 'Lock a character out of play (reversible)' },
  { key: 'character.money',        page: 'players', group: 'Characters', label: 'Adjust balances',     desc: 'Set cash, bank or black money', sensitive: true },
  { key: 'character.group',        page: 'players', group: 'Characters', label: 'Change group',        desc: 'Sets in-game staff rank — can promote', sensitive: true },
  { key: 'character.delete',       page: 'players', group: 'Characters', label: 'Delete character',    desc: 'Irreversible; removes all associated data', sensitive: true, destructive: true },

  // ── Flags ───────────────────────────────────────────────────────────
  { key: 'flag.add',    page: 'flagged', group: 'Flagged Players', label: 'Add flag',    desc: 'Put a player on the watchlist' },
  { key: 'flag.edit',   page: 'flagged', group: 'Flagged Players', label: 'Edit flag',   desc: 'Amend reason or severity' },
  { key: 'flag.remove', page: 'flagged', group: 'Flagged Players', label: 'Remove flag', desc: 'Clear a flag from the record', destructive: true },

  // ── Vehicles ────────────────────────────────────────────────────────
  { key: 'vehicle.edit',    page: 'vehicles', group: 'Vehicles', label: 'Edit vehicle',    desc: 'Plate, garage, impound and state' },
  { key: 'vehicle.add',     page: 'vehicles', group: 'Vehicles', label: 'Add vehicle',     desc: 'Register a new vehicle' },
  { key: 'vehicle.storage', page: 'vehicles', group: 'Vehicles', label: 'Edit trunk & glovebox', desc: 'Contents can hold cash and weapons' },
  { key: 'vehicle.delete',  page: 'vehicles', group: 'Vehicles', label: 'Delete vehicle',  desc: 'Remove a vehicle permanently', destructive: true },

  // ── Phones ──────────────────────────────────────────────────────────
  // Reading and altering someone's private messages is a different order of
  // access to renaming their handset, so the three surfaces are separate.
  { key: 'phone.deviceEdit',    page: 'phones', group: 'Phones', label: 'Edit devices',        desc: 'Phone numbers and assignment' },
  { key: 'phone.deviceDelete',  page: 'phones', group: 'Phones', label: 'Delete devices',      desc: 'Remove a handset record', destructive: true },
  { key: 'phone.messageEdit',   page: 'phones', group: 'Phones', label: 'Edit messages',       desc: 'Amend SMS and darkchat content', sensitive: true },
  { key: 'phone.messageDelete', page: 'phones', group: 'Phones', label: 'Delete messages',     desc: 'Remove SMS and darkchat records', sensitive: true, destructive: true },
  { key: 'phone.socialEdit',    page: 'phones', group: 'Phones', label: 'Edit social accounts', desc: 'Handles, posts and tweets' },
  { key: 'phone.socialDelete',  page: 'phones', group: 'Phones', label: 'Delete social posts',  desc: 'Remove posts and tweets', destructive: true },

  // ── Property & finance ──────────────────────────────────────────────
  { key: 'housing.edit',          page: 'housing', group: 'Property & Finance', label: 'Edit property',   desc: 'Ownership, price and state' },
  { key: 'housing.delete',        page: 'housing', group: 'Property & Finance', label: 'Delete property', desc: 'Remove a property record', destructive: true },
  { key: 'billing.billEdit',      page: 'billing', group: 'Property & Finance', label: 'Edit bills',      desc: 'Amend outstanding bills' },
  { key: 'billing.billDelete',    page: 'billing', group: 'Property & Finance', label: 'Delete bills',    desc: 'Write off a bill entirely', destructive: true },
  { key: 'billing.invoiceEdit',   page: 'billing', group: 'Property & Finance', label: 'Edit invoices',   desc: 'Amend society invoices' },
  { key: 'billing.invoiceDelete', page: 'billing', group: 'Property & Finance', label: 'Delete invoices', desc: 'Remove an invoice', destructive: true },

  // ── World configuration ─────────────────────────────────────────────
  { key: 'job.edit',               page: 'jobs',            group: 'World', label: 'Edit job labels',   desc: 'Rename an existing job' },
  { key: 'job.create',             page: 'jobs',            group: 'World', label: 'Create jobs',       desc: 'Add a new job' },
  { key: 'job.delete',             page: 'jobs',            group: 'World', label: 'Delete jobs',       desc: 'Remove a job and its grades', destructive: true },
  { key: 'job.gradeEdit',          page: 'jobs',            group: 'World', label: 'Edit grades',       desc: 'Grade labels, salary and rank' },
  { key: 'job.gradeCreate',        page: 'jobs',            group: 'World', label: 'Create grades',     desc: 'Add a grade to a job' },
  { key: 'job.gradeDelete',        page: 'jobs',            group: 'World', label: 'Delete grades',     desc: 'Remove a grade from a job', destructive: true },
  { key: 'catalog.modelEdit',      page: 'vehicle-catalog', group: 'World', label: 'Edit catalog models',   desc: 'Add or amend purchasable vehicles' },
  { key: 'catalog.modelDelete',    page: 'vehicle-catalog', group: 'World', label: 'Delete catalog models', desc: 'Remove a vehicle from the catalog', destructive: true },
  { key: 'catalog.categoryEdit',   page: 'vehicle-catalog', group: 'World', label: 'Edit categories',       desc: 'Dealership category structure' },
  { key: 'catalog.categoryDelete', page: 'vehicle-catalog', group: 'World', label: 'Delete categories',     desc: 'Remove a dealership category', destructive: true },
  { key: 'outfit.edit',            page: 'player-outfits',  group: 'World', label: 'Edit outfits',      desc: 'Rename saved outfits' },
  { key: 'outfit.delete',          page: 'player-outfits',  group: 'World', label: 'Delete outfits',    desc: 'Remove a saved outfit', destructive: true },
  { key: 'item.edit',              page: 'inventory',       group: 'World', label: 'Edit items',        desc: 'Item database entries' },
  // Society balances mint funds the same way a character balance does, so this
  // is separated from ordinary job editing rather than riding on it.
  { key: 'society.balance',        page: 'jobs',            group: 'World', label: 'Edit society funds', desc: 'Balances of job/society accounts', sensitive: true },

  // ── Staff operations ────────────────────────────────────────────────
  { key: 'sit.viewAll',    page: 'sits',         group: 'Staff', label: 'View all sits',    desc: "See every staff member's sits, not just your own" },
  { key: 'sit.editOthers', page: 'sits',         group: 'Staff', label: 'Amend others’ sits', desc: 'Correct a sit recorded by someone else' },
  { key: 'kpi.upload',     page: 'staff-report', group: 'Staff', label: 'Upload KPIs',      desc: 'Enter monthly KPI results for the team' },
  { key: 'staff.manage',   page: 'access-control', group: 'Staff', label: 'Manage accounts', desc: 'Create, disable and unlock staff accounts', sensitive: true },
  { key: 'role.manage',    page: 'access-control', group: 'Staff', label: 'Manage roles',    desc: 'Change what any role can do — including their own', sensitive: true },

  // ── Database ────────────────────────────────────────────────────────
  { key: 'db.rowEdit',    page: 'sql-browser',  group: 'Database', label: 'Edit table rows', desc: 'Single-row edits in the table browser', sensitive: true },
  { key: 'db.queryWrite', page: 'query-runner', group: 'Database', label: 'Run write SQL',   desc: 'Execute statements that modify data', sensitive: true, destructive: true },
];

const BY_KEY = new Map(ACTIONS.map((a) => [a.key, a]));

/** The catalogue, for the Access Control UI. */
function listActions() {
  return ACTIONS.map((a) => ({ ...a }));
}

/** Definition for one action key, or null. */
function actionDef(key) {
  return BY_KEY.get(key) || null;
}

/** Action keys grouped for display, preserving catalogue order. */
function groupedActions() {
  const groups = [];
  for (const a of ACTIONS) {
    let g = groups.find((x) => x.name === a.group);
    if (!g) { g = { name: a.group, actions: [] }; groups.push(g); }
    g.actions.push({ ...a });
  }
  return groups;
}

module.exports = { ACTIONS, listActions, actionDef, groupedActions };
