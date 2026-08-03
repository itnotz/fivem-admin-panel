const express = require('express');
const db = require('../db');
const { authMiddleware, hasPage, hasCapability } = require('../middleware');
const { hasColumns, pickColumn } = require('../lib/schema');
const { listUsers } = require('../users');
const { directionFor, meetsTarget, progressPercent } = require('../lib/kpi-metrics');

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
 *   me          always        personal record — sits, closed reports, KPIs
 *   reportStats reports       report volume and close-time statistics
 *   team        staff-report  how the team is performing
 *
 * A database-integrity block used to sit here too. It was removed with the
 * dashboard redesign: it ran three count queries on every load to show numbers
 * nobody acted on, and Content Audit already covers that ground properly.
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
    reportsClosed: 0, avgCloseMinutes: null,
    activeDays: 0, lastActive: null,
    recent: [], closedReports: [],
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

    // The reports themselves, not just the count — staff want to see what
    // they actually handled.
    const idCol = await reportIdCol();
    const nameCol = await reportNameCol();
    const subjectCol = await pickColumn('apollo_reports', ['subject', 'message']);
    out.closedReports = await safe(`
      SELECT id,
             ${nameCol ? `\`${nameCol}\`` : 'NULL'} AS player_name,
             ${idCol ? `\`${idCol}\`` : 'NULL'} AS identifier,
             ${subjectCol ? `\`${subjectCol}\`` : 'NULL'} AS subject,
             created_at, closed_at,
             TIMESTAMPDIFF(MINUTE, created_at, closed_at) AS close_minutes
      FROM apollo_reports
      WHERE closed_by_name = ? AND closed_at IS NOT NULL
      ORDER BY closed_at DESC LIMIT 8
    `, [username]);
  }

  // ── Sits (panel-owned table) ──
  out.sits = { total: 0, avgMinutes: null, openSits: 0, recent: [] };
  const [sitRow] = await safe(`
    SELECT COUNT(*) AS total,
           SUM(ended_at IS NULL) AS open_sits,
           ROUND(AVG(TIMESTAMPDIFF(MINUTE, started_at, ended_at)), 1) AS avg_min
    FROM staff_sits
    WHERE staff_username = ? AND started_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
  `, [username, days]);
  if (sitRow) {
    out.sits.total = num(sitRow.total);
    out.sits.openSits = num(sitRow.open_sits);
    out.sits.avgMinutes = sitRow.avg_min == null ? null : Number(sitRow.avg_min);
  }
  out.sits.recent = await safe(`
    SELECT id, player_name, player_identifier, reason, outcome,
           started_at, ended_at,
           TIMESTAMPDIFF(MINUTE, started_at, ended_at) AS duration_minutes
    FROM staff_sits WHERE staff_username = ?
    ORDER BY started_at DESC LIMIT 8
  `, [username]);

  // ── Month to date ────────────────────────────────────────────────────
  //
  // Progress through the current month, so someone can see whether they are
  // tracking against last month's targets while there is still time to act on
  // it — rather than finding out at month end.
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayOfMonth = now.getDate();

  // safe() returns the rows array, so read row zero rather than destructuring
  // it — destructuring hands back the row itself and every lookup then misses.
  const mSitRows = await safe(`
    SELECT COUNT(*) AS n FROM staff_sits
    WHERE staff_username = ?
      AND YEAR(started_at) = YEAR(CURDATE()) AND MONTH(started_at) = MONTH(CURDATE())
  `, [username]);
  const monthSits = num(mSitRows[0]?.n);

  let monthReports = 0;
  if (await hasColumns('apollo_reports', ['closed_by_name', 'closed_at'])) {
    const rows = await safe(`
      SELECT COUNT(*) AS n FROM apollo_reports
      WHERE closed_by_name = ? AND closed_at IS NOT NULL
        AND YEAR(closed_at) = YEAR(CURDATE()) AND MONTH(closed_at) = MONTH(CURDATE())
    `, [username]);
    monthReports = num(rows[0]?.n);
  }

  // Per-day counts, zero-filled so the chart has a point for every day so far
  // and a flat stretch reads as inactivity rather than missing data.
  const sitDays = await safe(`
    SELECT DAY(started_at) AS d, COUNT(*) AS n FROM staff_sits
    WHERE staff_username = ?
      AND YEAR(started_at) = YEAR(CURDATE()) AND MONTH(started_at) = MONTH(CURDATE())
    GROUP BY DAY(started_at)
  `, [username]);

  const byDay = Array.from({ length: dayOfMonth }, (_, i) => ({
    day: i + 1,
    sits: num(sitDays.find((r) => num(r.d) === i + 1)?.n),
  }));

  // Running total, which is what shows whether the line is keeping up.
  let running = 0;
  const cumulative = byDay.map((d) => { running += d.sits; return running; });

  out.thisMonth = {
    sits: monthSits,
    reportsClosed: monthReports,
    dayOfMonth,
    daysInMonth,
    byDay,
    cumulative,
    // Simple linear extrapolation: at this rate, where does the month land?
    projectedSits: dayOfMonth > 0 ? Math.round((monthSits / dayOfMonth) * daysInMonth) : 0,
    projectedReports: dayOfMonth > 0 ? Math.round((monthReports / dayOfMonth) * daysInMonth) : 0,
  };

  // ── Last month's KPIs, as entered by management ──
  const d = new Date();
  const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  const period = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  const kpiRows = await safe(
    `SELECT metric, target, actual, note FROM staff_kpis
     WHERE username = ? AND period_month = ? ORDER BY metric`,
    [username, period]
  );
  out.kpis = {
    month: period,
    entries: kpiRows.map((k) => {
      const target = k.target == null ? null : Number(k.target);
      const actual = k.actual == null ? null : Number(k.actual);
      return {
        metric: k.metric,
        target,
        actual,
        // Whether a bigger or smaller number is better is a property of the
        // metric — see config/kpi-metrics.json.
        direction: directionFor(k.metric),
        percent: progressPercent(actual, target, k.metric),
        met: meetsTarget(actual, target, k.metric),
        note: k.note,
      };
    }),
  };

  return out;
}

/**
 * Report statistics.
 *
 * Volume and close-time analysis rather than a live queue: reports on this
 * server close as soon as the page refreshes, so an "open reports" counter
 * would sit at zero and tell nobody anything. What is useful is how many come
 * in, how fast they get dealt with, and when they arrive.
 */
async function reportStatsBlock(days) {
  const out = {
    total: 0, inWindow: 0, today: 0, thisMonth: 0,
    avgCloseMinutes: null, fastestMinutes: null, slowestMinutes: null,
    selfClosedPct: null, byDay: [], byHour: [], topClosers: [],
  };
  if (!(await hasColumns('apollo_reports', ['id', 'created_at', 'closed_at']))) return out;

  const [row] = await safe(`
    SELECT COUNT(*) AS total,
           SUM(created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)) AS in_window,
           SUM(DATE(created_at) = CURDATE()) AS today,
           SUM(YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())) AS this_month,
           ROUND(AVG(CASE WHEN closed_at IS NOT NULL
                     THEN TIMESTAMPDIFF(MINUTE, created_at, closed_at) END), 1) AS avg_min,
           MIN(CASE WHEN closed_at IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, created_at, closed_at) END) AS fastest,
           MAX(CASE WHEN closed_at IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, created_at, closed_at) END) AS slowest,
           SUM(closed_by_name = '(Self-Closed)') AS self_closed
    FROM apollo_reports
  `, [days]);

  if (row) {
    out.total = num(row.total);
    out.inWindow = num(row.in_window);
    out.today = num(row.today);
    out.thisMonth = num(row.this_month);
    out.avgCloseMinutes = row.avg_min == null ? null : Number(row.avg_min);
    out.fastestMinutes = row.fastest == null ? null : num(row.fastest);
    out.slowestMinutes = row.slowest == null ? null : num(row.slowest);
    out.selfClosedPct = out.total
      ? Math.round((num(row.self_closed) / out.total) * 1000) / 10
      : null;
  }

  out.byDay = await safe(`
    SELECT DATE(created_at) AS day, COUNT(*) AS count
    FROM apollo_reports WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
    GROUP BY DATE(created_at) ORDER BY day
  `, [days]);

  const hourRows = await safe(`
    SELECT HOUR(created_at) AS hour, COUNT(*) AS count
    FROM apollo_reports WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    GROUP BY HOUR(created_at)
  `, [days]);
  // Fill gaps so the chart always renders 24 bars.
  out.byHour = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    count: num(hourRows.find((r) => num(r.hour) === h)?.count),
  }));

  out.topClosers = await safe(`
    SELECT closed_by_name AS staff, COUNT(*) AS closed,
           ROUND(AVG(TIMESTAMPDIFF(MINUTE, created_at, closed_at)), 1) AS avg_min
    FROM apollo_reports
    WHERE closed_at IS NOT NULL AND closed_by_name IS NOT NULL
      AND closed_by_name != '(Self-Closed)'
      AND closed_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    GROUP BY closed_by_name ORDER BY closed DESC LIMIT 6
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

  // Sits per staff member — the panel-owned measure of front-line work.
  const sitRows = await safe(`
    SELECT staff_username, COUNT(*) AS n FROM staff_sits
    WHERE started_at >= DATE_SUB(NOW(), INTERVAL ? DAY) GROUP BY staff_username
  `, [days]);
  const sits = new Map(sitRows.map((r) => [String(r.staff_username).toLowerCase(), num(r.n)]));

  const rows = roster.map((u) => {
    const key = u.username.toLowerCase();
    const a = audit.get(key);
    return {
      username: u.username,
      role: u.role,
      disabled: u.disabled,
      actions: num(a?.actions),
      sits: sits.get(key) || 0,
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

/* ── Endpoint ────────────────────────────────────────────────────────── */

// GET /api/dashboard/staff?days=30
router.get('/staff', authMiddleware, async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days) || 30, 1), 365);
  const role = req.user?.role;
  const username = req.user?.username;

  try {
    const canReports  = hasPage(role, 'reports');
    const canTeam     = hasPage(role, 'staff-report');

    const payload = {
      days,
      generatedAt: new Date().toISOString(),
      viewer: { username, role, canViewIPs: hasCapability(role, 'canViewIPs') },
      blocks: [],
    };

    // Personal stats are always included — it is the viewer's own record.
    payload.me = await meBlock(username, days);
    payload.blocks.push('me');

    if (canReports) {
      payload.reportStats = await reportStatsBlock(days);
      payload.blocks.push('reportStats');
    }
    if (canTeam) {
      payload.team = await teamBlock(days);
      payload.blocks.push('team');
    }

    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
