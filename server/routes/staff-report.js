const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');
const { hasColumns } = require('../lib/schema');
const { listUsers } = require('../users');

const router = express.Router();
const canAccess = requirePage('staff-report');

/**
 * Staff accountability reporting.
 *
 * Answers the questions a lead asks at the end of a shift cycle: who is
 * actually working, how fast are reports being answered, who is issuing
 * sanctions, and has anyone gone quiet. The panel already stores all of this —
 * it was just spread across the audit log, the sanctions table and the report
 * queue with no way to read it per person.
 *
 * The roster comes from staff.json (so staff with zero activity still show up
 * as zero rather than vanishing), and the counts come from the database.
 *
 * Read-only — this router never writes.
 */

/** Clamp the reporting window to something a query can survive. */
function windowDays(raw) {
  const n = parseInt(raw);
  if (!n || n < 1) return 30;
  return Math.min(n, 365);
}

/**
 * Audit-log actions grouped into the buckets a lead cares about.
 * Mirrors the labels written by middleware.js ACTION_LABELS.
 */
const ACTION_BUCKETS = {
  edits:   `(action LIKE 'Edited%' OR action LIKE 'Toggled%')`,
  creates: `(action LIKE 'Created%' OR action LIKE 'Added%')`,
  deletes: `(action LIKE 'Deleted%' OR action LIKE 'Removed%' OR action LIKE 'Revoked%')`,
  views:   `(action LIKE 'Viewed%' OR action LIKE 'Searched%')`,
  logins:  `(action LIKE 'Staff login%')`,
};

/** Per-staff aggregates from the audit log. */
async function auditAggregates(days) {
  if (!(await hasColumns('staff_audit_logs', ['performed_by', 'action', 'created_at']))) return new Map();

  const buckets = Object.entries(ACTION_BUCKETS)
    .map(([name, cond]) => `SUM(${cond}) AS ${name}`)
    .join(', ');

  const [rows] = await db.query(`
    SELECT performed_by,
           COUNT(*) AS actions,
           ${buckets},
           MAX(created_at) AS last_active,
           COUNT(DISTINCT DATE(created_at)) AS active_days
    FROM staff_audit_logs
    WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    GROUP BY performed_by
  `, [days]);

  return new Map(rows.map((r) => [String(r.performed_by).toLowerCase(), r]));
}

/** Per-staff sanction counts. */
async function sanctionAggregates(days) {
  if (!(await hasColumns('sanctions', ['issued_by', 'type', 'created_at']))) return new Map();

  const [rows] = await db.query(`
    SELECT issued_by,
           COUNT(*)                  AS sanctions,
           SUM(type = 'ban')         AS bans,
           SUM(type = 'kick')        AS kicks,
           SUM(type = 'warning')     AS warnings,
           SUM(type = 'verbal')      AS verbals,
           SUM(status = 'revoked')   AS revoked
    FROM sanctions
    WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    GROUP BY issued_by
  `, [days]);

  return new Map(rows.map((r) => [String(r.issued_by).toLowerCase(), r]));
}

/**
 * Per-staff report-handling stats.
 *
 * apollo_reports records the closer as a display name, which is not guaranteed
 * to equal the panel username — some installs also carry an identifier column
 * (`closed_by`). Select it only when it exists, and let the caller match on
 * whichever identities came back.
 */
async function reportAggregates(days) {
  if (!(await hasColumns('apollo_reports', ['closed_by_name', 'closed_at', 'created_at']))) return [];

  const hasCloserId = await hasColumns('apollo_reports', ['closed_by']);
  const closerId = hasCloserId ? 'closed_by' : 'NULL AS closed_by';

  const [rows] = await db.query(`
    SELECT closed_by_name,
           ${closerId},
           COUNT(*) AS reports_closed,
           ROUND(AVG(TIMESTAMPDIFF(MINUTE, created_at, closed_at)), 1) AS avg_close_minutes,
           MAX(closed_at) AS last_closed
    FROM apollo_reports
    WHERE closed_at IS NOT NULL
      AND closed_by_name IS NOT NULL
      AND closed_by_name != '(Self-Closed)'
      AND closed_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    GROUP BY ${hasCloserId ? 'closed_by, ' : ''}closed_by_name
  `, [days]);

  return rows;
}

/** Match a report-aggregate row to a panel username on either identity column. */
function reportsFor(reportRows, username) {
  const key = username.toLowerCase();
  const matches = reportRows.filter((r) =>
    String(r.closed_by_name || '').toLowerCase() === key ||
    String(r.closed_by || '').toLowerCase() === key
  );
  if (!matches.length) return { reports_closed: 0, avg_close_minutes: null, last_closed: null };

  const total = matches.reduce((s, r) => s + Number(r.reports_closed), 0);
  // Weight each group's mean by its own volume so the blended average is honest.
  const weighted = matches.reduce((s, r) => s + (Number(r.avg_close_minutes) || 0) * Number(r.reports_closed), 0);
  const last = matches.reduce((m, r) => (!m || (r.last_closed && r.last_closed > m) ? r.last_closed : m), null);

  return {
    reports_closed: total,
    avg_close_minutes: total ? Math.round((weighted / total) * 10) / 10 : null,
    last_closed: last,
  };
}

/** The assembled per-staff rows, shared by the JSON and CSV endpoints. */
async function buildRoster(days) {
  const [audit, sanctions, reportRows] = await Promise.all([
    auditAggregates(days),
    sanctionAggregates(days),
    reportAggregates(days),
  ]);

  const roster = listUsers().map((u) => {
    const key = u.username.toLowerCase();
    const a = audit.get(key) || {};
    const s = sanctions.get(key) || {};
    const r = reportsFor(reportRows, u.username);

    const lastActive = [a.last_active, r.last_closed]
      .filter(Boolean)
      .sort((x, y) => new Date(y) - new Date(x))[0] || null;

    return {
      username: u.username,
      role: u.role,
      disabled: u.disabled,
      createdAt: u.createdAt,

      actions:     Number(a.actions) || 0,
      edits:       Number(a.edits) || 0,
      creates:     Number(a.creates) || 0,
      deletes:     Number(a.deletes) || 0,
      views:       Number(a.views) || 0,
      logins:      Number(a.logins) || 0,
      activeDays:  Number(a.active_days) || 0,

      sanctions:   Number(s.sanctions) || 0,
      bans:        Number(s.bans) || 0,
      kicks:       Number(s.kicks) || 0,
      warnings:    Number(s.warnings) || 0,
      verbals:     Number(s.verbals) || 0,
      revoked:     Number(s.revoked) || 0,

      reportsClosed:   r.reports_closed,
      avgCloseMinutes: r.avg_close_minutes,

      lastActive,
    };
  });

  roster.sort((a, b) =>
    (b.actions + b.sanctions + b.reportsClosed) - (a.actions + a.sanctions + a.reportsClosed) ||
    a.username.localeCompare(b.username)
  );

  return roster;
}

// GET /api/staff-report/overview?days=30
router.get('/overview', authMiddleware, canAccess, async (req, res) => {
  const days = windowDays(req.query.days);
  try {
    const staff = await buildRoster(days);

    const totals = staff.reduce((t, s) => ({
      staff:         t.staff + 1,
      active:        t.active + (s.actions > 0 || s.reportsClosed > 0 ? 1 : 0),
      inactive:      t.inactive + (s.actions === 0 && s.reportsClosed === 0 && !s.disabled ? 1 : 0),
      actions:       t.actions + s.actions,
      sanctions:     t.sanctions + s.sanctions,
      reportsClosed: t.reportsClosed + s.reportsClosed,
    }), { staff: 0, active: 0, inactive: 0, actions: 0, sanctions: 0, reportsClosed: 0 });

    const closers = staff.filter((s) => s.avgCloseMinutes != null && s.reportsClosed > 0);
    const totalClosed = closers.reduce((n, s) => n + s.reportsClosed, 0);
    totals.avgCloseMinutes = totalClosed
      ? Math.round((closers.reduce((n, s) => n + s.avgCloseMinutes * s.reportsClosed, 0) / totalClosed) * 10) / 10
      : null;

    res.json({ days, generatedAt: new Date().toISOString(), totals, staff });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/staff-report/timeline?days=30 — daily staff-action volume
router.get('/timeline', authMiddleware, canAccess, async (req, res) => {
  const days = windowDays(req.query.days);
  try {
    const out = { days, audit: [], sanctions: [], hourly: [] };

    if (await hasColumns('staff_audit_logs', ['created_at'])) {
      const [rows] = await db.query(`
        SELECT DATE(created_at) AS day, COUNT(*) AS count
        FROM staff_audit_logs
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        GROUP BY DATE(created_at) ORDER BY day
      `, [days]);
      out.audit = rows;

      const [hourRows] = await db.query(`
        SELECT HOUR(created_at) AS hour, COUNT(*) AS count
        FROM staff_audit_logs
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
        GROUP BY HOUR(created_at)
      `, [days]);
      // Fill the gaps so the chart always has 24 bars.
      out.hourly = Array.from({ length: 24 }, (_, h) => ({
        hour: h,
        count: Number(hourRows.find((r) => Number(r.hour) === h)?.count) || 0,
      }));
    }

    if (await hasColumns('sanctions', ['created_at'])) {
      const [rows] = await db.query(`
        SELECT DATE(created_at) AS day, COUNT(*) AS count
        FROM sanctions
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        GROUP BY DATE(created_at) ORDER BY day
      `, [days]);
      out.sanctions = rows;
    }

    res.json(out);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/staff-report/member/:username?days=30 — one staff member in detail
router.get('/member/:username', authMiddleware, canAccess, async (req, res) => {
  const days = windowDays(req.query.days);
  const username = req.params.username;

  try {
    const roster = await buildRoster(days);
    const summary = roster.find((s) => s.username.toLowerCase() === username.toLowerCase());
    if (!summary) return res.status(404).json({ error: 'Staff member not found' });

    const detail = { days, summary, recentActions: [], sanctions: [], actionBreakdown: [] };

    if (await hasColumns('staff_audit_logs', ['performed_by', 'action', 'created_at'])) {
      const [recent] = await db.query(`
        SELECT l.id, l.action, l.target, l.created_at,
               NULLIF(TRIM(CONCAT(COALESCE(u.firstname,''),' ',COALESCE(u.lastname,''))),'') AS target_name
        FROM staff_audit_logs l
        LEFT JOIN users u ON u.identifier = l.target
        WHERE l.performed_by = ? AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
        ORDER BY l.created_at DESC
        LIMIT 100
      `, [username, days]);
      detail.recentActions = recent;

      const [breakdown] = await db.query(`
        SELECT action, COUNT(*) AS count
        FROM staff_audit_logs
        WHERE performed_by = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
        GROUP BY action ORDER BY count DESC LIMIT 20
      `, [username, days]);
      detail.actionBreakdown = breakdown;
    }

    if (await hasColumns('sanctions', ['issued_by', 'created_at', 'identifier'])) {
      const [sanctions] = await db.query(`
        SELECT s.id, s.type, s.reason, s.duration, s.status, s.created_at, s.identifier,
               NULLIF(TRIM(CONCAT(COALESCE(u.firstname,''),' ',COALESCE(u.lastname,''))),'') AS target_name
        FROM sanctions s
        LEFT JOIN users u ON u.identifier = s.identifier
        WHERE s.issued_by = ? AND s.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
        ORDER BY s.created_at DESC
        LIMIT 100
      `, [username, days]);
      detail.sanctions = sanctions;
    }

    res.json(detail);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** RFC 4180 escaping — quote anything containing a comma, quote or newline. */
function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// GET /api/staff-report/export?days=30 — the roster as CSV
router.get('/export', authMiddleware, canAccess, async (req, res) => {
  const days = windowDays(req.query.days);
  try {
    const staff = await buildRoster(days);

    const headers = [
      'Username', 'Role', 'Disabled', 'Total Actions', 'Edits', 'Creates', 'Deletes',
      'Views', 'Logins', 'Active Days', 'Sanctions', 'Bans', 'Kicks', 'Warnings',
      'Verbals', 'Revoked', 'Reports Closed', 'Avg Close (min)', 'Last Active',
    ];
    const lines = [headers.join(',')];

    for (const s of staff) {
      lines.push([
        s.username, s.role, s.disabled ? 'yes' : 'no', s.actions, s.edits, s.creates,
        s.deletes, s.views, s.logins, s.activeDays, s.sanctions, s.bans, s.kicks,
        s.warnings, s.verbals, s.revoked, s.reportsClosed,
        s.avgCloseMinutes ?? '', s.lastActive ? new Date(s.lastActive).toISOString() : '',
      ].map(csvCell).join(','));
    }

    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="staff-report-${days}d-${stamp}.csv"`);
    // Excel needs a BOM to read UTF-8 names correctly.
    res.send('﻿' + lines.join('\r\n'));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
