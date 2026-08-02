const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireCapability, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `flagged` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('flagged'));

// GET /stats — headline figures for the page's metric row. Declared before
// any parameterised route so 'stats' is never read as a path parameter.
// Source: flagged_users.
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const [[r]] = await db.query(
      `SELECT COUNT(*) total, SUM(flagged IN (1,2)) active, SUM(admin_only=1) admin_only FROM flagged_users`);
    res.json({ total: Number(r.total)||0, active: Number(r.active)||0, adminOnly: Number(r.admin_only)||0 });
  } catch (err) {
    // A schema this panel does not have is not an error worth failing on.
    if (['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR','ER_BAD_DB_ERROR'].includes(err.code)) return res.json({ unavailable: true });
    res.status(500).json({ error: err.message });
  }
});


// license:abc123 → char1:abc123 for users table JOIN
const LICENSE_TO_CHAR = `CONCAT('char1:', SUBSTRING(f.license, 9))`;

// GET /api/flagged?search=&page=&limit=&filter=all|active|admin
router.get('/', authMiddleware, async (req, res) => {
  const { search = '', page = 1, limit = 50, filter = 'all' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const like = `%${search}%`;
  const filterClause = filter === 'active' ? 'AND f.flagged IN (1, 2)'
    : filter === 'admin' ? 'AND f.admin_only = 1' : '';
  try {
    const [rows] = await db.query(
      `SELECT f.id, f.license, f.reason, f.flagged, f.timestamp, f.notify, f.admin_only, f.added_by,
              CONCAT(u.firstname, ' ', u.lastname) AS player_name,
              CONCAT(a.firstname, ' ', a.lastname) AS added_by_name
       FROM flagged_users f
       LEFT JOIN users u ON u.identifier = ${LICENSE_TO_CHAR}
       LEFT JOIN users a ON a.identifier = f.added_by
       WHERE (f.license LIKE ? OR f.reason LIKE ? OR CONCAT(u.firstname,' ',u.lastname) LIKE ?) ${filterClause}
       ORDER BY f.timestamp DESC
       LIMIT ? OFFSET ?`,
      [like, like, like, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM flagged_users f
       LEFT JOIN users u ON u.identifier = ${LICENSE_TO_CHAR}
       WHERE (f.license LIKE ? OR f.reason LIKE ? OR CONCAT(u.firstname,' ',u.lastname) LIKE ?) ${filterClause}`,
      [like, like, like]
    );
    res.json({ records: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/flagged — add a flag
// Writing flags is gated per-page rather than by the global canEdit flag, so a
// role can be read-only on characters while still managing the watchlist.
router.post('/', authMiddleware, requireAction('flag.add'), async (req, res) => {
  const { license, reason, admin_only = 0 } = req.body;
  if (!license || !reason) return res.status(400).json({ error: 'license and reason are required' });
  try {
    const [result] = await db.query(
      `INSERT INTO flagged_users (license, reason, flagged, timestamp, notify, admin_only, added_by)
       VALUES (?, ?, 1, NOW(), '[]', ?, ?)`,
      [license.trim(), reason.trim(), admin_only ? 1 : 0, req.user?.identifier || req.user?.username || null]
    );
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/flagged/:id — edit a flag (all columns)
router.put('/:id', authMiddleware, requireAction('flag.edit'), async (req, res) => {
  const { license, reason, flagged, admin_only, added_by, notify } = req.body;
  try {
    const [[existing]] = await db.query('SELECT license, added_by, notify FROM flagged_users WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Flag not found' });
    await db.query(
      `UPDATE flagged_users SET license=?, reason=?, flagged=?, admin_only=?, added_by=?, notify=? WHERE id=?`,
      [
        license || existing.license,
        reason,
        parseInt(flagged) >= 0 ? parseInt(flagged) : 1,
        admin_only ? 1 : 0,
        added_by || existing.added_by || null,
        JSON.stringify(Array.isArray(notify) ? notify : (existing.notify ? JSON.parse(existing.notify) : [])),
        req.params.id
      ]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/flagged/:id — remove a flag
// Removing a flag is destructive, so it stays on canDelete rather than write.
router.delete('/:id', authMiddleware, requireAction('flag.remove'), async (req, res) => {
  try {
    await db.query('DELETE FROM flagged_users WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
