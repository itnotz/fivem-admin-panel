const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');
const router = express.Router();
// Every route in this router requires read access to the `player-outfits` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('player-outfits'));


router.get('/', authMiddleware, async (req, res) => {
  const search = req.query.search?.trim() || '';
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;
  try {
    const where  = search
      ? 'WHERE o.outfitname LIKE ? OR o.citizenid LIKE ? OR u.firstname LIKE ? OR u.lastname LIKE ?'
      : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`] : [];

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM player_outfits o
       LEFT JOIN users u ON u.identifier = o.citizenid ${where}`,
      params
    );

    const [rows] = await db.query(
      `SELECT o.id, o.citizenid, o.outfitname, o.model,
              CONCAT(u.firstname, ' ', u.lastname) AS owner_name
       FROM player_outfits o
       LEFT JOIN users u ON u.identifier = o.citizenid
       ${where}
       ORDER BY o.citizenid ASC, o.outfitname ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, requireAction('outfit.edit'), async (req, res) => {
  const id         = parseInt(req.params.id);
  const { outfitname } = req.body;
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  if (!outfitname?.trim()) return res.status(400).json({ error: 'outfitname required' });
  try {
    const [[row]] = await db.query('SELECT outfitname FROM player_outfits WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Outfit not found' });
    req.auditBefore = { outfitname: row.outfitname };
    await db.query('UPDATE player_outfits SET outfitname = ? WHERE id = ?', [outfitname.trim(), id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authMiddleware, requireAction('outfit.delete'), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const [[row]] = await db.query('SELECT outfitname FROM player_outfits WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Outfit not found' });
    req.auditBefore = { outfitname: row.outfitname };
    await db.query('DELETE FROM player_outfit_codes WHERE outfitid = ?', [id]);
    await db.query('DELETE FROM player_outfits WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
