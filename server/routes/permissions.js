const express = require('express');
const fs = require('fs');
const path = require('path');
const { authMiddleware, requirePage } = require('../middleware');
const { groupedActions, actionDef } = require('../config/actions');

const router = express.Router();
const CONFIG_PATH = path.join(__dirname, '../config/permissions.json');

// Every page key the panel gates on. `migrate()` writes this onto the owner
// role, so a key missing here shows as unchecked in Access Control even though
// the locked owner role can still reach it.
// Keep in sync with the `page` values in client/src/lib/pageRegistry.js.
const ALL_PAGES = [
  'players', 'player-outfits', 'flagged', 'vehicles', 'vehicle-catalog', 'phones',
  'inventory', 'jobs', 'housing', 'billing', 'content-audit', 'reports',
  'dossier', 'sits', 'staff-report', 'access-control', 'notifications',
  'logs', 'sql-browser', 'query-runner',
];

const BUILTIN_LABELS  = { owner: 'Owner', management: 'Management', admin: 'Admin' };
const BUILTIN_COLORS  = { owner: '#2596be', management: '#dc2626', admin: '#ec4899' };
const BUILTIN_ORDERS  = { owner: 0, management: 1, admin: 2 };

const DEFAULT_PERMISSIONS = {
  owner: {
    label: 'Owner', locked: true,
    pages: ALL_PAGES, canEdit: true, canDelete: true,
    color: '#2596be', order: 0,
  },
  management: {
    label: 'Management', locked: false,
    pages: ALL_PAGES, canEdit: true, canDelete: true,
    color: '#dc2626', order: 1,
  },
  admin: {
    label: 'Admin', locked: false,
    pages: ALL_PAGES, canEdit: true, canDelete: true,
    color: '#ec4899', order: 2,
  },
};

function migrate(perms) {
  // Migrate old page keys to new names
  for (const role of Object.values(perms)) {
    if (!role.pages) continue;
    if (role.pages.includes('staff') || role.pages.includes('permissions')) {
      role.pages = role.pages.filter(p => p !== 'staff' && p !== 'permissions');
      if (!role.pages.includes('access-control')) role.pages.push('access-control');
    }
  }
  for (const [key, role] of Object.entries(perms)) {
    if (!role.label)             role.label    = BUILTIN_LABELS[key] || key;
    if (!role.pages)             role.pages    = [];
    // Drop action keys that no longer exist in the catalogue, so a renamed or
    // retired action cannot linger in a role and confuse the toggle list.
    if (Array.isArray(role.actions)) role.actions = role.actions.filter((a) => actionDef(a));
    // A write list must be a subset of what the role can read, or the UI would
    // offer edit controls for a page the role cannot open.
    if (Array.isArray(role.pagesWrite)) role.pagesWrite = role.pagesWrite.filter((p) => role.pages.includes(p));
    if (role.canEdit   === undefined) role.canEdit   = false;
    if (role.canDelete === undefined) role.canDelete = false;
    if (!role.color)             role.color    = BUILTIN_COLORS[key] || '#8b5cf6';
    if (role.order === undefined) role.order   = BUILTIN_ORDERS[key] ?? 10;
  }
  if (!perms.owner) {
    perms.owner = { ...DEFAULT_PERMISSIONS.owner };
  } else {
    perms.owner.locked = true;
    perms.owner.pages  = ALL_PAGES;
    perms.owner.canEdit   = true;
    perms.owner.canDelete = true;
  }
  if (!perms.management) {
    perms.management = { ...DEFAULT_PERMISSIONS.management };
  }
  return perms;
}

function loadPermissions() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      return migrate(raw);
    }
  } catch {}
  return { ...DEFAULT_PERMISSIONS };
}

function savePermissions(perms) {
  const dir = path.dirname(CONFIG_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  migrate(perms); // enforce invariants before writing
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(perms, null, 2));
}

// GET /api/permissions
router.get('/', authMiddleware, (req, res) => {
  res.json(loadPermissions());
});

// GET /api/permissions/actions — the action catalogue, grouped for the UI.
// Served to any signed-in user because the client needs it to decide which
// edit controls to render, not just to draw the Access Control screen.
router.get('/actions', authMiddleware, (req, res) => {
  res.json({ groups: groupedActions() });
});

// PUT /api/permissions
router.put('/', authMiddleware, requirePage('access-control'), (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Invalid body' });
    savePermissions(body);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
