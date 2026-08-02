const express = require('express');
const db = require('../db');
const { authMiddleware, hasPage, hasCapability } = require('../middleware');
const { hasColumns, pickColumn } = require('../lib/schema');
const { listUsers } = require('../users');

const router = express.Router();

/**
 * Role-aware staffing dashboard.
 *
 * The original /api/dashboard/summary is a database-health view — player and
 * vehicle counts, duplicate plates, orphaned rows — and it returns the same
 * payload to everyone holding a login. That is a DBA's dashboard, not a
 * moderator's, and it leaks server-wide integrity data to roles that hold no
 * technical pages.
 *
 * This endpoint answers "what should *I* be doing right now", and composes
 * itself from the caller's page permissions:
 *
 *   me         always          personal accountability
 *   queue      reports/flagged what is waiting to be actioned
 *   moderation sanctions       recent disciplinary activity
 *   team       staff-report    how the team is performing
 *   health     sql-browser     database integrity
 *
 * A block the role cannot access is never computed and never sent — the
 * filtering is server-side, so the client cannot reveal it by inspecting the
 * payload. `blocks` tells the client what it got so it can lay out only what
 * is present.
 *
 * Read-only.
 */

/** Run a query, degrading to a fallback if the table/column is absent. */
async function safe(sql, params = [], fallback = []) {
  try {
    const [rows] = await db.query(sql, params);
    return rows;
  } catch {
    return fallback;
  }
}

const num = (v) => Number(v) || 0;

/** Whichever column apollo_reports uses to identify the reporting player. */
const reportIdCol = () => pickColumn('apollo_reports', ['reporter_identifier', 'player_identifier']);
const reportNameCol = () => pickColumn('apollo_reports', ['reporter_name', 'player_name']);

/* ── Blocks ──────────────────────────────────────────────────────────── */

/**
 * Personal stats for the signed-in staff member.
 * Everyone gets this — it is their own activity, not anyone else's.
 */
async function meBlock(username, days) {
  const out = {
    actions: 0, edits: 0, deletes: 0,
    sanctions: 0, reportsClosed: 0,
    avgCloseMinutes: null, activeDays: 0, lastActive: null,
    recent: [],
  };

  if (await hasColumns('staff_audit_logs', ['performed_by', 'action', 'created_at'])) {
    const [row] = await safe(`
      SELECT COUNT(*) AS actions,
             SUM(action LIKE 'Edited%' OR action LIKE 'Toggled%') AS edits,
             SUM(action LIKE 'Deleted%' OR action LIKE 'Removed%' OR action LIKE 'Revoked%') AS deletes,
             COUNT(DISTINCT DATE(created_at)) AS active_days,
             MAX(created_at) AS last_active
      FROM staff_audit_logs
      WHERE performed_by = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    `, [username, days]);
    if (row) {
      out.actions = num(row.actions);
      out.edits = num(row.edits);
      out.deletes = num(row.deletes);
      out.activeDays = num(row.active_days);
      out.lastActive = row.last_active;
    }

    out.recent = await safe(`
      SELECT id, action, target, created_at
      FROM staff_audit_logs
      WHERE performed_by = ?
      ORDER BY created_at DESC LIMIT 6
    `, [username]);
  }

  if (await hasColumns('sanctions', ['issued_by', 'created_at'])) {
    const [row] = await safe(
      `SELECT COUNT(*) AS n FROM sanctions
       WHERE issued_by = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
      [username, days]
    );
    out.sanctions = num(row?.n);
  }

  if (await hasColumns('apollo_reports', ['closed_by_name', 'closed_at'])) {
    const [row] = await safe(`
      SELECT COUNT(*) AS n,
             ROUND(AVG(TIMESTAMPDIFF(MINUTE, created_at, closed_at)), 1) AS avg_min
      FROM apollo_reports
      WHERE closed_by_name = ? AND closed_at IS NOT NULL
        AND closed_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    `, [username, days]);
    out.reportsClosed = num(row?.n);
    out.avgCloseMinutes = row?.avg_min != null ? Number(row.avg_min) : null;
  }

  return out;
}

/** What is waiting to be actioned right now. */
async function queueBlock(canSeeReports, canSeeFlagged) {
  const out = { openReports: 0, unclaimedReports: 0, oldestOpenMinutes: null, activeFlags: 0, items: [] };

  if (canSeeReports && await hasColumns('apollo_reports', ['id', 'created_at', 'closed_at'])) {
    const hasClaimed = await hasColumns('apollo_reports', ['claimed_by_name']);
    const [row] = await safe(`
      SELECT COUNT(*) AS open_n,
             ${hasClaimed ? "SUM(claimed_by_name IS NULL OR claimed_by_name = '')" : 'NULL'} AS unclaimed_n,
             MAX(TIMESTAMPDIFF(MINUTE, created_at, NOW())) AS oldest_min
      FROM apollo_reports WHERE closed_at IS NULL
    `);
    out.openReports = num(row?.open_n);
    out.unclaimedReports = row?.unclaimed_n == null ? null : num(row.unclaimed_n);
    out.oldestOpenMinutes = row?.oldest_min == null ? null : num(row.oldest_min);

    const idCol = await reportIdCol();
    const nameCol = await reportNameCol();
    const subjectCol = await pickColumn('apollo_reports', ['subject', 'message']);
    if (idCol) {
      const rows = await safe(`
        SELECT id,
               ${nameCol ? `\`${nameCol}\`` : 'NULL'} AS player_name,
               \`${idCol}\` AS identifier,
               ${subjectCol ? `\`${subjectCol}\`` : 'NULL'} AS subject,
               created_at,
               TIMESTAMPDIFF(MINUTE, created_at, NOW()) AS waiting_minutes
        FROM apollo_reports WHERE closed_at IS NULL
        ORDER BY created_at ASC LIMIT 6
      `);
      out.items = rows.map((r) => ({
        kind: 'report',
        id: r.id,
        title: r.subject || `Report #${r.id}`,
        player: r.player_name,
        identifier: r.identifier,
        waitingMinutes: num(r.waiting_minutes),
        route: '/reports',
      }));
    }
  }

  if (canSeeFlagged && await hasColumns('flagged_users', ['flagged'])) {
    const [row] = await safe(`SELECT COUNT(*) AS n FROM flagged_users WHERE flagged IN (1, 2)`);
    out.activeFlags = num(row?.n);
  }

  return out;
}

/** Recent disciplinary activity across the server. */
async function moderationBlock(days) {
  const out = { total: 0, activeBans: 0, expiringSoon: 0, recent: [], byDay: [] };
  if (!(await hasColumns('sanctions', ['type', 'status', 'created_at']))) return out;

  const [row] = await safe(`
    SELECT COUNT(*) AS total,
           SUM(type = 'ban' AND status = 'active') AS active_bans,
           SUM(status = 'active' AND expires_at IS NOT NULL
               AND expires_at BETWEEN NOW() AND NOW() + INTERVAL 24 HOUR) AS expiring
    FROM sanctions WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
  `, [days]);
  out.total = num(row?.total);
  out.activeBans = num(row?.active_bans);
  out.expiringSoon = num(row?.expiring);

  out.recent = await safe(`
    SELECT s.id, s.type, s.reason, s.issued_by, s.status, s.created_at,
           NULLIF(TRIM(CONCAT(COALESCE(u.firstname,''),' ',COALESCE(u.lastname,''))),'') AS target_name
    FROM sanctions s LEFT JOIN users u ON u.identifier = s.identifier
    ORDER BY s.created_at DESC LIMIT 6
  `);

  out.byDay = await safe(`
    SELECT DATE(created_at) AS day, COUNT(*) AS count
    FROM sanctions WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
    GROUP BY DATE(created_at) ORDER BY day
  `, [days]);

  return out;
}

/** How the team as a whole is doing. Management-tier only. */
async function teamBlock(days) {
  const roster = listUsers();
  const out = { staffCount: roster.length, activeCount: 0, inactive: [], leaderboard: [] };

  let audit = new Map();
  if (await hasColumns('staff_audit_logs', ['performed_by', 'created_at'])) {
    const rows = await safe(`
      SELECT performed_by, COUNT(*) AS actions, MAX(created_at) AS last_active
      FROM staff_audit_logs
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
      GROUP BY performed_by
    `, [days]);
    audit = new Map(rows.map((r) => [String(r.performed_by).toLowerCase(), r]));
  }

  let sanctions = new Map();
  if (await hasColumns('sanctions', ['issued_by', 'created_at'])) {
    const rows = await safe(`
      SELECT issued_by, COUNT(*) AS n FROM sanctions
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) GROUP BY issued_by
    `, [days]);
    sanctions = new Map(rows.map((r) => [String(r.issued_by).toLowerCase(), num(r.n)]));
  }

  const rows = roster.map((u) => {
    const key = u.username.toLowerCase();
    const a = audit.get(key);
    return {
      username: u.username,
      role: u.role,
      disabled: u.disabled,
      actions: num(a?.actions),
      sanctions: sanctions.get(key) || 0,
      lastActive: a?.last_active || null,
    };
  });

  out.activeCount = rows.filter((r) => r.actions > 0).length;
  out.leaderboard = [...rows].sort((a, b) => b.actions - a.actions).slice(0, 6);
  out.inactive = rows
    .filter((r) => !r.disabled && r.actions === 0)
    .map((r) => ({ username: r.username, role: r.role, lastActive: r.lastActive }));

  return out;
}

/** Database integrity — a technical concern, not a moderation one. */
async function healthBlock() {
  const checks = [];

  const push = async (key, label, sql, route, warnAt, issueAt) => {
    const rows = await safe(sql, [], null);
    if (rows === null) return;
    const count = num(rows[0]?.cnt);
    const status = count >= issueAt ? 'issue' : count >= warnAt ? 'warn' : 'ok';
    checks.push({ key, label, count, status, route });
  };

  await push('duplicate_plates', 'Duplicate Plates',
    'SELECT COUNT(*) AS cnt FROM (SELECT plate FROM owned_vehicles GROUP BY plate HAVING COUNT(*) > 1) t',
    '/vehicles', 1, 5);
  await push('orphaned_vehicles', 'Orphaned Vehicles',
    'SELECT COUNT(*) AS cnt FROM owned_vehicles ov WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.identifier = ov.owner)',
    '/vehicles', 1, 20);
  await push('missing_names', 'Missing Character Names',
    "SELECT COUNT(*) AS cnt FROM users WHERE firstname IS NULL OR firstname = '' OR lastname IS NULL OR lastname = ''",
    '/players', 1, 10);

  return { checks };
}

/* ── Endpoint ────────────────────────────────────────────────────────── */

// GET /api/dashboard/staff?days=30
router.get('/staff', authMiddleware, async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days) || 30, 1), 365);
  const role = req.user?.role;
  const username = req.user?.username;

  try {
    const canReports  = hasPage(role, 'reports');
    const canFlagged  = hasPage(role, 'flagged');
    const canSanctions = hasPage(role, 'sanctions');
    const canTeam     = hasPage(role, 'staff-report');
    // Database integrity is a technical concern — gate it on the SQL browser
    // rather than content-audit, so moderation roles aren't shown schema noise.
    const canHealth   = hasPage(role, 'sql-browser');

    const payload = {
      days,
      generatedAt: new Date().toISOString(),
      viewer: { username, role, canViewIPs: hasCapability(role, 'canViewIPs') },
      blocks: [],
    };

    // Personal stats are always included — it is the viewer's own record.
    payload.me = await meBlock(username, days);
    payload.blocks.push('me');

    if (canReports || canFlagged) {
      payload.queue = await queueBlock(canReports, canFlagged);
      payload.blocks.push('queue');
    }
    if (canSanctions) {
      payload.moderation = await moderationBlock(days);
      payload.blocks.push('moderation');
    }
    if (canTeam) {
      payload.team = await teamBlock(days);
      payload.blocks.push('team');
    }
    if (canHealth) {
      payload.health = await healthBlock();
      payload.blocks.push('health');
    }

    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
