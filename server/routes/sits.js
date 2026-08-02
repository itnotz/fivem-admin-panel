const express = require('express');
const db = require('../db');
const { authMiddleware, hasPage, requirePage } = require('../middleware');

const router = express.Router();

/**
 * Staff sits — a record of a staff member sitting with a player.
 *
 * Unlike the rest of the reporting work this table is panel-owned and
 * written here (see lib/migrations.js). Nothing in-game produces it.
 *
 * Visibility rule: a staff member can always see and record their own sits,
 * whatever their role. Seeing anyone else's requires the `sits` page — so a
 * moderator gets a personal log without being handed the whole team's.
 */

const OUTCOMES = ['resolved', 'warning', 'kick', 'ban', 'no_action', 'escalated', 'other'];

/**
 * MySQL DATETIME rejects the ISO-8601 'Z' suffix a browser's toISOString()
 * produces, so normalise to 'YYYY-MM-DD HH:MM:SS' in UTC. Returns null for
 * empty or unparseable input rather than letting an Invalid Date through.
 */
function toMysqlDateTime(value) {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

/** Rows the caller is allowed to see, as a WHERE fragment. */
function scopeFor(req) {
  if (hasPage(req.user?.role, 'sits')) return { clause: '1=1', params: [] };
  return { clause: 's.staff_username = ?', params: [req.user.username] };
}

function shape(row) {
  return {
    id: row.id,
    staff: row.staff_username,
    player: { name: row.player_name, identifier: row.player_identifier },
    reportId: row.report_id,
    reason: row.reason,
    outcome: row.outcome,
    notes: row.notes,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    // Null while a sit is still open, so the UI can show "in progress".
    durationMinutes: row.duration_minutes == null ? null : Number(row.duration_minutes),
    createdBy: row.created_by,
  };
}

const SELECT = `
  s.id, s.staff_username, s.player_identifier, s.player_name, s.report_id,
  s.reason, s.outcome, s.notes, s.started_at, s.ended_at, s.created_by,
  TIMESTAMPDIFF(MINUTE, s.started_at, s.ended_at) AS duration_minutes`;

// GET /api/sits?staff=&player=&outcome=&days=&page=&limit=
router.get('/', authMiddleware, async (req, res) => {
  const { staff = '', player = '', outcome = '', days = '' } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 25));
  const offset = (page - 1) * limit;

  const scope = scopeFor(req);
  const conditions = [scope.clause];
  const params = [...scope.params];

  if (staff)   { conditions.push('s.staff_username = ?'); params.push(staff); }
  if (player)  { conditions.push('(s.player_identifier LIKE ? OR s.player_name LIKE ?)'); params.push(`%${player}%`, `%${player}%`); }
  if (outcome && OUTCOMES.includes(outcome)) { conditions.push('s.outcome = ?'); params.push(outcome); }
  if (days)    { conditions.push('s.started_at >= DATE_SUB(NOW(), INTERVAL ? DAY)'); params.push(Math.min(365, parseInt(days) || 30)); }

  const where = conditions.join(' AND ');

  try {
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM staff_sits s WHERE ${where}`, params
    );
    const [rows] = await db.query(
      `SELECT ${SELECT} FROM staff_sits s WHERE ${where}
       ORDER BY s.started_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({
      sits: rows.map(shape),
      total: Number(total) || 0,
      page, limit,
      scope: hasPage(req.user?.role, 'sits') ? 'all' : 'own',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sits/stats?days=30 — summary for the caller's visible scope
router.get('/stats', authMiddleware, async (req, res) => {
  const days = Math.min(365, Math.max(1, parseInt(req.query.days) || 30));
  const scope = scopeFor(req);

  try {
    const [[row]] = await db.query(`
      SELECT COUNT(*) AS total,
             SUM(s.ended_at IS NULL) AS open_sits,
             ROUND(AVG(TIMESTAMPDIFF(MINUTE, s.started_at, s.ended_at)), 1) AS avg_minutes,
             COUNT(DISTINCT s.player_identifier) AS distinct_players
      FROM staff_sits s
      WHERE ${scope.clause} AND s.started_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    `, [...scope.params, days]);

    const [byOutcome] = await db.query(`
      SELECT COALESCE(s.outcome, 'unrecorded') AS outcome, COUNT(*) AS count
      FROM staff_sits s
      WHERE ${scope.clause} AND s.started_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
      GROUP BY s.outcome ORDER BY count DESC
    `, [...scope.params, days]);

    res.json({
      days,
      total: Number(row.total) || 0,
      openSits: Number(row.open_sits) || 0,
      avgMinutes: row.avg_minutes == null ? null : Number(row.avg_minutes),
      distinctPlayers: Number(row.distinct_players) || 0,
      byOutcome,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sits — record a sit
router.post('/', authMiddleware, async (req, res) => {
  const {
    staff, playerIdentifier, playerName, reportId,
    reason, outcome, notes, startedAt, endedAt,
  } = req.body || {};

  // Recording a sit for someone else is a supervisory act.
  const target = (staff || req.user.username).trim();
  if (target.toLowerCase() !== req.user.username.toLowerCase() && !hasPage(req.user?.role, 'sits')) {
    return res.status(403).json({ error: 'You can only record your own sits' });
  }
  if (outcome && !OUTCOMES.includes(outcome)) {
    return res.status(400).json({ error: `outcome must be one of: ${OUTCOMES.join(', ')}` });
  }

  try {
    const [result] = await db.query(
      `INSERT INTO staff_sits
        (staff_username, player_identifier, player_name, report_id, reason,
         outcome, notes, started_at, ended_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()), ?, ?)`,
      [
        target,
        playerIdentifier || null,
        playerName || null,
        reportId ? parseInt(reportId) : null,
        reason || null,
        outcome || null,
        notes || null,
        toMysqlDateTime(startedAt),
        toMysqlDateTime(endedAt),
        req.user.username,
      ]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/sits/:id — amend a sit (own sit, or the sits page for anyone's)
router.put('/:id(\\d+)', authMiddleware, async (req, res) => {
  const id = parseInt(req.params.id);
  const { reason, outcome, notes, endedAt } = req.body || {};

  if (outcome && !OUTCOMES.includes(outcome)) {
    return res.status(400).json({ error: `outcome must be one of: ${OUTCOMES.join(', ')}` });
  }

  try {
    const [[before]] = await db.query('SELECT * FROM staff_sits WHERE id = ?', [id]);
    if (!before) return res.status(404).json({ error: 'Sit not found' });

    const isOwn = before.staff_username.toLowerCase() === req.user.username.toLowerCase();
    if (!isOwn && !hasPage(req.user?.role, 'sits')) {
      return res.status(403).json({ error: 'You can only amend your own sits' });
    }
    req.auditBefore = { reason: before.reason, outcome: before.outcome, ended_at: before.ended_at };

    await db.query(
      `UPDATE staff_sits
       SET reason = COALESCE(?, reason),
           outcome = COALESCE(?, outcome),
           notes = COALESCE(?, notes),
           ended_at = COALESCE(?, ended_at)
       WHERE id = ?`,
      [reason ?? null, outcome ?? null, notes ?? null, toMysqlDateTime(endedAt), id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/sits/:id — supervisory only; a sit is a record, not a draft
router.delete('/:id(\\d+)', authMiddleware, requirePage('sits'), async (req, res) => {
  try {
    const [[row]] = await db.query('SELECT staff_username FROM staff_sits WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ error: 'Sit not found' });
    req.auditBefore = { staff_username: row.staff_username };
    await db.query('DELETE FROM staff_sits WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
