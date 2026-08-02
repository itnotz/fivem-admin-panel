const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const db = require('./db');
const { findById } = require('./users');
const { actionDef } = require('./config/actions');
require('dotenv').config();

const PERMS_PATH = path.join(__dirname, 'config/permissions.json');
function loadPermsSync() {
  try { return JSON.parse(fs.readFileSync(PERMS_PATH, 'utf8')); } catch { return {}; }
}

// Old page keys that map to access-control (backward compat during migration)
const PAGE_ALIASES = { 'access-control': ['access-control', 'staff', 'permissions'] };

/**
 * Predicate form of the page check.
 *
 * requirePage is a guard, but composing surfaces (the dashboard) need to ask
 * "may this role see X?" without rejecting the request. Both share this so the
 * rules can't drift apart.
 */
function hasPage(roleName, page) {
  const accepted = PAGE_ALIASES[page] || [page];
  const role = loadPermsSync()[roleName];
  if (!role) return false;
  return !!role.locked || accepted.some(p => (role.pages || []).includes(p));
}

// Dynamic page-based access check — reads permissions.json on every call
function requirePage(page) {
  return (req, res, next) => {
    if (hasPage(req.user?.role, page)) return next();
    res.status(403).json({ error: 'Insufficient permissions' });
  };
}

/**
 * May this role *write* to `page`?
 *
 * `canEdit` is global, which cannot express "read characters, but write
 * flags" — granting canEdit to let a moderator manage flags would also unlock
 * character editing. `pagesWrite` is the per-page answer.
 *
 * Roles predating pagesWrite fall back to the old behaviour (global canEdit
 * plus read access to the page), so existing definitions keep working.
 */
function hasPageWrite(roleName, page) {
  const role = loadPermsSync()[roleName];
  if (!role) return false;
  if (role.locked) return true;
  if (!hasPage(roleName, page)) return false;
  if (Array.isArray(role.pagesWrite)) {
    const accepted = PAGE_ALIASES[page] || [page];
    return accepted.some(p => role.pagesWrite.includes(p));
  }
  return role.canEdit === true;
}

function requirePageWrite(page) {
  return (req, res, next) => {
    if (hasPageWrite(req.user?.role, page)) return next();
    res.status(403).json({ error: 'You do not have write access to this page' });
  };
}

/**
 * May this role perform a specific action?
 *
 * The finest of the three tiers. A role that carries an `actions` list is
 * governed by it — the Access Control panel writes the complete set of enabled
 * toggles, so a key that is absent is switched off. A role with no list falls
 * back to coarse page-write access, which is what every role did before
 * actions existed.
 *
 * An action is always additionally bounded by its page: granting
 * `character.money` to a role that cannot write to `players` does nothing, so
 * a stale toggle can never widen access on its own.
 */
function hasAction(roleName, actionKey) {
  const role = loadPermsSync()[roleName];
  if (!role) return false;
  if (role.locked) return true;

  const def = actionDef(actionKey);
  // Unknown key: fail closed rather than silently allowing a typo'd guard.
  if (!def) return false;
  if (!hasPageWrite(roleName, def.page)) return false;

  if (Array.isArray(role.actions)) return role.actions.includes(actionKey);
  return true; // no fine-grained list — page-write already said yes
}

function requireAction(actionKey) {
  return (req, res, next) => {
    if (hasAction(req.user?.role, actionKey)) return next();
    const def = actionDef(actionKey);
    res.status(403).json({
      error: def ? `Your role cannot ${def.label.toLowerCase()}` : 'Insufficient permissions',
    });
  };
}

/**
 * Capability check — the fine-grained flags in permissions.json
 * (canViewIPs, canViewSensitive, canExport, canRunWriteSQL …) that sit
 * alongside the coarse `pages` list.
 *
 * `locked` roles (owner) hold every capability. Everyone else must have the
 * flag set explicitly, so a new capability defaults to closed.
 */
function hasCapability(roleName, capability) {
  const role = loadPermsSync()[roleName];
  if (!role) return false;
  return !!role.locked || role[capability] === true;
}

/** Route guard form of hasCapability. */
function requireCapability(capability) {
  return (req, res, next) => {
    if (hasCapability(req.user?.role, capability)) return next();
    res.status(403).json({ error: 'Insufficient permissions' });
  };
}

// Routes to skip entirely (noisy, low-value)
const SKIP_PATHS = ['/api/auth/me', '/api/stats'];
const SKIP_PREFIXES = ['/api/logs'];

// Explicit action labels — GET routes are only logged if listed here
const ACTION_LABELS = {
  'GET /api/players/:identifier':                () => 'Viewed player profile',
  'PUT /api/players/:identifier/accounts':       () => 'Edited player money',
  'PUT /api/players/:identifier/job':            () => 'Edited player job',
  'PUT /api/players/:identifier/group':          () => 'Edited player group',
  'PUT /api/players/:identifier/character':      () => 'Edited player character',
  'PUT /api/players/:identifier/vehicles/:plate':              () => 'Edited vehicle',
  'PUT /api/players/:identifier/inventory/slot/:slot':         () => 'Edited inventory item',
  'POST /api/players/:identifier/inventory/item':              () => 'Added inventory item',
  'DELETE /api/players/:identifier/inventory/slot/:slot':      () => 'Removed inventory item',
  'POST /api/players/:identifier/vehicles':                    () => 'Added vehicle to player',
  'DELETE /api/players/:identifier/vehicles/:plate':           () => 'Removed vehicle from player',
  'POST /api/players/:identifier/jobs':                        () => 'Added secondary job',
  'DELETE /api/players/:identifier/jobs/:job':                 () => 'Removed secondary job',
  'POST /api/players/:identifier/transactions':                () => 'Added invoice',
  'PUT /api/players/:identifier/transactions/:id':             () => 'Edited invoice',
  'DELETE /api/players/:identifier/transactions/:id':          () => 'Deleted invoice',
  'PUT /api/players/:identifier/address':                      () => 'Edited player address',
  'PUT /api/players/:identifier/disable':                      () => 'Toggled character disabled state',
  'DELETE /api/players/:identifier':                           () => 'Deleted character',
  'POST /api/jobs':                                            () => 'Created job',
  'DELETE /api/jobs/:name':                                    () => 'Deleted job',
  'PUT /api/jobs/:name':                                       () => 'Edited job label',
  'PUT /api/jobs/:name/grades/:grade':                         () => 'Edited job grade',
  'POST /api/jobs/:name/grades':                               () => 'Added job grade',
  'DELETE /api/jobs/:name/grades/:grade':                      () => 'Deleted job grade',
  'POST /api/auth/staff':                                      () => 'Created staff account',
  'POST /api/auth/login':                        (req) => `Staff login: ${req.body?.username || '?'}`,
  'POST /api/vehicles':                                        () => 'Added vehicle',
  'PUT /api/vehicles/:plate':                                  () => 'Edited vehicle',
  'DELETE /api/vehicles/:plate':                               () => 'Deleted vehicle',
};

function resolveLabel(req) {
  const method = req.method;
  const routePath = req.route?.path;
  const mountPath = req.baseUrl || '';
  const suffix = routePath === '/' ? '' : (routePath || '');
  const fullPattern = `${method} ${mountPath}${suffix}`;
  const fn = ACTION_LABELS[fullPattern];
  return fn ? fn(req) : null;
}

async function writeLog(username, action, target, details, ip) {
  try {
    await db.query(
      'INSERT INTO staff_audit_logs (performed_by, action, target, details, ip) VALUES (?, ?, ?, ?, ?)',
      [username, action, target || null, details || null, ip || null]
    );
  } catch {}
}

function auditLog(req, res, next) {
  if (SKIP_PREFIXES.some(p => req.path.startsWith(p))) return next();
  if (SKIP_PATHS.includes(req.path)) return next();

  const origJson = res.json.bind(res);
  res.json = function (data) {
    if (res.statusCode < 400 && req.user) {
      const action = resolveLabel(req);
      // GETs only logged when explicitly listed in ACTION_LABELS
      if (!action) return origJson(data);
      const target = req.params?.identifier || req.params?.plate || req.params?.id || null;
      const details = JSON.stringify(
        req.method === 'GET'
          ? {}
          : { before: req.auditBefore || null, after: sanitiseBody(req.body) }
      );
      writeLog(req.user.username, action, target, details, req.ip);
    }
    return origJson(data);
  };
  next();
}

// Call this directly from routes that don't have req.user at the time of logging (e.g. login)
function logDirect(username, action, target, details, ip) {
  writeLog(username, action, target, JSON.stringify(details), ip);
}

function sanitiseBody(body) {
  if (!body) return {};
  const out = { ...body };
  if (out.password) out.password = '***';
  return out;
}

function authMiddleware(req, res, next) {
  const header = req.headers['authorization'];
  if (!header) return res.status(401).json({ error: 'No token provided' });

  const token = header.startsWith('Bearer ') ? header.slice(7) : header;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = findById(decoded.id);
    if (!user) return res.status(401).json({ error: 'Account not found' });
    if (user.disabled) return res.status(403).json({ error: 'Account disabled' });
    if (user.revokedAt && decoded.iat < new Date(user.revokedAt).getTime() / 1000) {
      return res.status(401).json({ error: 'Session revoked. Please sign in again.' });
    }
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function adminOnly(req, res, next) {
  if (!['owner', 'management', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// Admin or management can perform data edits (management > admin)
function adminOrManagement(req, res, next) {
  if (!['owner', 'management', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
}

// Management only — logs, account management
function managementOnly(req, res, next) {
  if (!['owner', 'management'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Management access required' });
  }
  next();
}

// Kept as alias for backwards compat
const managementOrAdmin = adminOrManagement;

module.exports = {
  authMiddleware, adminOnly, adminOrManagement, managementOnly, managementOrAdmin,
  requirePage, hasPage, hasPageWrite, requirePageWrite,
  hasAction, requireAction, hasCapability, requireCapability,
  auditLog, logDirect,
};
