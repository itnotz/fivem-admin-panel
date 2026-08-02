const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, hasPage } = require('../middleware');
const { listUsers } = require('../users');
const { directionFor, meetsTarget, progressPercent, listMetrics } = require('../lib/kpi-metrics');

const router = express.Router();

/**
 * Monthly staff KPIs.
 *
 * Management enters each month's results at month end; staff see their own
 * figures on the dashboard. There is no automatic derivation here on purpose —
 * these are the numbers management has agreed and signed off, which is not the
 * same thing as what can be counted out of the audit log.
 *
 * Read scope mirrors sits: your own always, everyone's only with the
 * `staff-report` page. Writing requires that page too.
 */

const canManage = requirePage('staff-report');

/** 'YYYY-MM'. Anything else is rejected rather than coerced. */
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The calendar month before `date`, as 'YYYY-MM'. */
function previousMonth(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function shape(row) {
  const target = row.target == null ? null : Number(row.target);
  const actual = row.actual == null ? null : Number(row.actual);
  return {
    id: row.id,
    username: row.username,
    month: row.period_month,
    metric: row.metric,
    target,
    actual,
    // Direction comes from config/kpi-metrics.json, not the row: it is a
    // property of the metric, and the panel's DB user cannot ALTER a table to
    // add a column anyway.
    direction: directionFor(row.metric),
    percent: progressPercent(actual, target, row.metric),
    met: meetsTarget(actual, target, row.metric),
    note: row.note,
    uploadedBy: row.uploaded_by,
    uploadedAt: row.uploaded_at,
  };
}

// GET /api/kpis/mine?month=YYYY-MM  (defaults to last month)
router.get('/mine', authMiddleware, async (req, res) => {
  const month = MONTH_RE.test(req.query.month || '') ? req.query.month : previousMonth();
  try {
    const [rows] = await db.query(
      `SELECT * FROM staff_kpis WHERE username = ? AND period_month = ? ORDER BY metric`,
      [req.user.username, month]
    );
    res.json({ month, username: req.user.username, kpis: rows.map(shape) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/kpis/metrics — the metric catalogue, for populating the entry form
router.get('/metrics', authMiddleware, (req, res) => {
  res.json({ metrics: listMetrics() });
});

// GET /api/kpis/months — periods that have data, newest first
router.get('/months', authMiddleware, async (req, res) => {
  const scopeAll = hasPage(req.user?.role, 'staff-report');
  try {
    const [rows] = await db.query(
      `SELECT period_month, COUNT(*) AS entries, COUNT(DISTINCT username) AS staff
       FROM staff_kpis ${scopeAll ? '' : 'WHERE username = ?'}
       GROUP BY period_month ORDER BY period_month DESC LIMIT 36`,
      scopeAll ? [] : [req.user.username]
    );
    res.json({ months: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/kpis?month=&username=  — everyone's, management only
router.get('/', authMiddleware, canManage, async (req, res) => {
  const month = MONTH_RE.test(req.query.month || '') ? req.query.month : previousMonth();
  const username = req.query.username || '';
  const params = [month];
  let where = 'period_month = ?';
  if (username) { where += ' AND username = ?'; params.push(username); }

  try {
    const [rows] = await db.query(
      `SELECT * FROM staff_kpis WHERE ${where} ORDER BY username, metric`, params
    );
    // Staff with no entries this month are useful to see — that's the gap.
    const entered = new Set(rows.map((r) => r.username.toLowerCase()));
    const missing = listUsers()
      .filter((u) => !u.disabled && !entered.has(u.username.toLowerCase()))
      .map((u) => ({ username: u.username, role: u.role }));

    res.json({ month, kpis: rows.map(shape), missing });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/kpis — upsert a month's rows
// body: { month, entries: [{ username, metric, target, actual, note }] }
router.post('/', authMiddleware, canManage, async (req, res) => {
  const { month, entries } = req.body || {};

  if (!MONTH_RE.test(month || '')) {
    return res.status(400).json({ error: 'month must be in YYYY-MM format' });
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ error: 'entries must be a non-empty array' });
  }
  if (entries.length > 500) {
    return res.status(400).json({ error: 'Too many entries in one upload (max 500)' });
  }

  const known = new Set(listUsers().map((u) => u.username.toLowerCase()));
  const rows = [];
  const rejected = [];

  for (const e of entries) {
    const username = String(e?.username || '').trim();
    const metric = String(e?.metric || '').trim();

    if (!username || !metric) {
      rejected.push({ entry: e, why: 'username and metric are required' });
      continue;
    }
    // Guard against typo'd names silently creating orphan rows nobody sees.
    if (!known.has(username.toLowerCase())) {
      rejected.push({ entry: e, why: `no staff account named "${username}"` });
      continue;
    }
    const numOrNull = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
    rows.push([
      username, month, metric,
      numOrNull(e.target), numOrNull(e.actual),
      e.note ? String(e.note).slice(0, 512) : null,
      req.user.username,
    ]);
  }

  if (!rows.length) {
    return res.status(400).json({ error: 'No valid entries', rejected });
  }

  try {
    // Re-uploading a month corrects it rather than duplicating — the unique
    // key is (username, period_month, metric).
    const [result] = await db.query(
      `INSERT INTO staff_kpis
         (username, period_month, metric, target, actual, note, uploaded_by)
       VALUES ?
       ON DUPLICATE KEY UPDATE
         target = VALUES(target),
         actual = VALUES(actual),
         note = VALUES(note),
         uploaded_by = VALUES(uploaded_by)`,
      [rows]
    );
    res.json({ ok: true, month, accepted: rows.length, rejected, affected: result.affectedRows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/kpis/:id
router.delete('/:id(\\d+)', authMiddleware, canManage, async (req, res) => {
  try {
    const [[row]] = await db.query('SELECT username, period_month, metric FROM staff_kpis WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ error: 'KPI entry not found' });
    req.auditBefore = row;
    await db.query('DELETE FROM staff_kpis WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
