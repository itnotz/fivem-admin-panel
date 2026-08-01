const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, logDirect } = require('../middleware');

const router = express.Router();
const sanctionsOnly = requirePage('sanctions');

const TYPES = ['verbal', 'kick', 'warning', 'ban'];
const STATUSES = ['active', 'expired', 'revoked'];

// rows are returned with a nested `target` the UI renders directly
const SELECT = `
  s.id, s.type, s.reason, s.duration, s.issued_by, s.status,
  s.created_at, s.expires_at, s.revoked_by, s.revoked_at,
  s.identifier,
  CONCAT(COALESCE(u.firstname, 'Unknown'), ' ', COALESCE(u.lastname, '')) AS target_name`;

function shape(row) {
  return {
    id: row.id,
    type: row.type,
    reason: row.reason,
    duration: row.duration,
    issued_by: row.issued_by,
    status: row.status,
    created_at: row.created_at,
    expires_at: row.expires_at,
    revoked_by: row.revoked_by,
    revoked_at: row.revoked_at,
    target: {
      name: (row.target_name || '').trim() || 'Unknown',
      identifier: row.identifier,
    },
  };
}

// GET /api/sanctions?search=&type=&status=&page=&limit=
router.get('/', authMiddleware, sanctionsOnly, async (req, res) => {
  const { search = '', type = '', status = '', page = 1, limit = 25 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const like = `%${search}%`;

  const conditions = [
    `(s.reason LIKE ? OR s.issued_by LIKE ? OR s.identifier LIKE ?
      OR CONCAT(COALESCE(u.firstname,''), ' ', COALESCE(u.lastname,'')) LIKE ?)`,
  ];
  const params = [like, like, like, like];

  if (TYPES.includes(type)) {
    conditions.push('s.type = ?');
    params.push(type);
  }
  if (STATUSES.includes(status)) {
    conditions.push('s.status = ?');
    params.push(status);
  }

  const where = conditions.join(' AND ');

  try {
    const [rows] = await db.query(
      `SELECT ${SELECT}
       FROM sanctions s
       LEFT JOIN users u ON u.identifier = s.identifier
       WHERE ${where}
       ORDER BY s.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total
       FROM sanctions s
       LEFT JOIN users u ON u.identifier = s.identifier
       WHERE ${where}`,
      params
    );

    res.json({ sanctions: rows.map(shape), total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sanctions/stats
router.get('/stats', authMiddleware, sanctionsOnly, async (req, res) => {
  try {
    const [[stats]] = await db.query(`
      SELECT
        COUNT(*) AS total,
        SUM(type = 'ban' AND status = 'active') AS active_bans,
        SUM(type = 'warning' AND status = 'active') AS active_warnings,
        SUM(status = 'active' AND expires_at IS NOT NULL
            AND expires_at BETWEEN NOW() AND NOW() + INTERVAL 24 HOUR) AS expiring_soon
      FROM sanctions`);

    res.json({
      total: Number(stats.total) || 0,
      active_bans: Number(stats.active_bans) || 0,
      active_warnings: Number(stats.active_warnings) || 0,
      expiring_soon: Number(stats.expiring_soon) || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/sanctions/:id
router.put('/:id', authMiddleware, sanctionsOnly, async (req, res) => {
  const id = parseInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });

  const { type, reason, duration, status } = req.body || {};

  if (type && !TYPES.includes(type)) return res.status(400).json({ error: 'Invalid type' });
  if (status && !STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  try {
    const [[before]] = await db.query('SELECT * FROM sanctions WHERE id = ?', [id]);
    if (!before) return res.status(404).json({ error: 'Sanction not found' });
    req.auditBefore = { type: before.type, reason: before.reason, duration: before.duration, status: before.status };

    await db.query(
      `UPDATE sanctions
       SET type = COALESCE(?, type),
           reason = COALESCE(?, reason),
           duration = COALESCE(?, duration),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [type ?? null, reason ?? null, duration ?? null, status ?? null, id]
    );

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/sanctions/:id/revoke
router.put('/:id/revoke', authMiddleware, sanctionsOnly, async (req, res) => {
  const id = parseInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });

  try {
    const [[row]] = await db.query('SELECT identifier, type, status FROM sanctions WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Sanction not found' });
    if (row.status !== 'active') return res.status(400).json({ error: 'Sanction is not active' });

    await db.query(
      `UPDATE sanctions SET status = 'revoked', revoked_by = ?, revoked_at = NOW() WHERE id = ?`,
      [req.user.username, id]
    );

    logDirect(req.user.username, 'Revoked sanction', row.identifier, { id, type: row.type }, req.ip);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
