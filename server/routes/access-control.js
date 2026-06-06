const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('../db');
const { authMiddleware, requirePage, logDirect } = require('../middleware');
const { listUsers, revokeSession } = require('../users');

const router = express.Router();
const acOnly = requirePage('access-control');
const INVITES_PATH = path.join(__dirname, '../config/invites.json');

// Auth-related action patterns to surface as access events
const ACCESS_WHERE = [
  "action LIKE 'Staff login%'",
  "action LIKE 'Failed login%'",
  "action LIKE 'Disabled staff%'",
  "action LIKE 'Enabled staff%'",
  "action LIKE 'Linked Discord%'",
  "action LIKE 'Unlinked Discord%'",
  "action LIKE 'Unlocked staff%'",
  "action LIKE 'Permissions saved%'",
].join(' OR ');

// GET /api/access-control/login-stats — last successful login per username
router.get('/login-stats', authMiddleware, acOnly, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT performed_by, ip, created_at
       FROM staff_audit_logs
       WHERE action LIKE 'Staff login%'
         AND id IN (
           SELECT MAX(id) FROM staff_audit_logs
           WHERE action LIKE 'Staff login%'
           GROUP BY performed_by
         )`
    );
    const stats = {};
    for (const row of rows) {
      stats[row.performed_by] = { lastLogin: row.created_at, lastIp: row.ip };
    }
    res.json(stats);
  } catch {
    res.json({});
  }
});

// GET /api/access-control/events — recent auth/access events
router.get('/events', authMiddleware, acOnly, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT performed_by, action, target, ip, created_at
       FROM staff_audit_logs
       WHERE ${ACCESS_WHERE}
       ORDER BY created_at DESC LIMIT 25`
    );
    res.json(rows);
  } catch {
    res.json([]);
  }
});

// ── Invites (file-backed) ──────────────────────────────────
function loadInvites() {
  try { if (fs.existsSync(INVITES_PATH)) return JSON.parse(fs.readFileSync(INVITES_PATH, 'utf8')); } catch {}
  return [];
}
function saveInvites(list) {
  const dir = path.dirname(INVITES_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(INVITES_PATH, JSON.stringify(list, null, 2));
}
function activeInvites() {
  return loadInvites().filter(i => new Date(i.expiresAt).getTime() > Date.now());
}

// GET /api/access-control/invites
router.get('/invites', authMiddleware, acOnly, (req, res) => res.json(activeInvites()));

// POST /api/access-control/invites
router.post('/invites', authMiddleware, acOnly, (req, res) => {
  const { username, role } = req.body;
  if (!username?.trim() || !role) return res.status(400).json({ error: 'username and role required' });
  const list = activeInvites();
  if (list.find(i => i.username.toLowerCase() === username.toLowerCase())) {
    return res.status(409).json({ error: `An invite for "${username}" already exists.` });
  }
  const invite = {
    id: Date.now().toString(),
    username: username.trim(),
    role,
    invitedBy: req.user?.username || '?',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
  list.push(invite);
  saveInvites(list);
  res.json(invite);
});

// DELETE /api/access-control/invites/:id
router.delete('/invites/:id', authMiddleware, acOnly, (req, res) => {
  const list = loadInvites().filter(i => i.id !== req.params.id);
  saveInvites(list);
  res.json({ ok: true });
});

// ── Sessions ────────────────────────────────────────────────

// GET /api/access-control/sessions — staff sessions derived from audit logs
router.get('/sessions', authMiddleware, acOnly, async (req, res) => {
  try {
    const users = listUsers();
    if (!users.length) return res.json([]);

    const usernames = users.map(u => u.username);
    const placeholders = usernames.map(() => '?').join(',');

    const [loginRows] = await db.query(
      `SELECT performed_by, ip, MAX(created_at) AS last_login
       FROM staff_audit_logs
       WHERE action LIKE 'Staff login%' AND performed_by IN (${placeholders})
       GROUP BY performed_by`,
      usernames
    );
    const [activityRows] = await db.query(
      `SELECT performed_by, MAX(created_at) AS last_active
       FROM staff_audit_logs
       WHERE performed_by IN (${placeholders})
       GROUP BY performed_by`,
      usernames
    );

    const loginMap = {};
    for (const r of loginRows) loginMap[r.performed_by] = r;
    const activityMap = {};
    for (const r of activityRows) activityMap[r.performed_by] = r;

    const sessions = users
      .filter(u => loginMap[u.username])
      .map(u => ({
        id: u.id,
        username: u.username,
        role: u.role,
        ip: loginMap[u.username]?.ip || '—',
        started: loginMap[u.username]?.last_login || null,
        lastActive: activityMap[u.username]?.last_active || null,
        status: u.revokedAt ? 'revoked' : 'active',
      }))
      .sort((a, b) => new Date(b.lastActive || 0) - new Date(a.lastActive || 0));

    res.json(sessions);
  } catch { res.json([]); }
});

// POST /api/access-control/sessions/:id/revoke
router.post('/sessions/:id/revoke', authMiddleware, acOnly, async (req, res) => {
  try {
    const user = revokeSession(req.params.id);
    logDirect(req.user.username, 'Session revoked', user.username, {}, req.ip);
    res.json({ ok: true, username: user.username });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
