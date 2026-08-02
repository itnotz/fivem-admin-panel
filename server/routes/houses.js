const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `housing` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('housing'));

// GET /stats — headline figures for the page's metric row. Declared before
// any parameterised route so 'stats' is never read as a path parameter.
// Source: housing_v3.
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const [[r]] = await db.query(
      `SELECT COUNT(*) total, SUM(ownerInfo IS NOT NULL AND ownerInfo NOT IN ('','null')) owned, SUM(JSON_UNQUOTE(JSON_EXTRACT(salesInfo,'$.forSale')) = 'true') for_sale FROM housing_v3`);
    res.json({ total: Number(r.total)||0, owned: Number(r.owned)||0, forSale: Number(r.for_sale)||0 });
  } catch (err) {
    // A schema this panel does not have is not an error worth failing on.
    if (['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR','ER_BAD_DB_ERROR'].includes(err.code)) return res.json({ unavailable: true });
    res.status(500).json({ error: err.message });
  }
});


function parseRows(allRows) {
  return allRows.map(r => {
    let oi = {}, hi = {}, si = {}, sh = {};
    try { oi = JSON.parse(r.ownerInfo || '{}'); } catch {}
    try { hi = JSON.parse(r.houseInfo || '{}'); } catch {}
    try { si = JSON.parse(r.salesInfo || '{}'); } catch {}
    try { sh = JSON.parse(r.shell || '{}'); } catch {}
    return {
      houseId:           r.houseId,
      locked:            r.locked,
      lastEntry:         r.lastEntry,
      lastupdate:        r.lastupdate,
      player_identifier: oi.identifier || null,
      player_name:       oi.name || null,
      address:           [hi.streetNumber, hi.streetName, hi.suburb].filter(Boolean).join(' ') || null,
      suburb:            hi.suburb || null,
      for_sale:          (si.forSale === true || si.forSale === 'true') ? 1 : 0,
      sale_price:        parseInt(si.salePrice) || 0,
      shell_model:       sh.model || null,
      houseKeys:         r.houseKeys,
    };
  });
}

// GET /api/houses?search=&page=1&limit=50&filter=all|for_sale|locked
router.get('/', authMiddleware, async (req, res) => {
  const { search = '', page = 1, limit = 50, filter = 'all' } = req.query;
  const s = search.toLowerCase().trim();

  try {
    const [allRows] = await db.query(
      `SELECT houseId, locked, houseInfo, salesInfo, ownerInfo, houseKeys, shell, lastEntry, lastupdate FROM housing_v3`
    );

    const parsed = parseRows(allRows);

    const searched = s
      ? parsed.filter(r =>
          (r.houseId           || '').toLowerCase().includes(s) ||
          (r.player_name       || '').toLowerCase().includes(s) ||
          (r.player_identifier || '').toLowerCase().includes(s) ||
          (r.address           || '').toLowerCase().includes(s)
        )
      : parsed;

    const forSaleCount = searched.filter(r => r.for_sale === 1).length;
    const lockedCount  = searched.filter(r => r.locked   === 1).length;

    const filtered = filter === 'for_sale' ? searched.filter(r => r.for_sale === 1)
      : filter === 'locked'   ? searched.filter(r => r.locked   === 1)
      : searched;

    const total = filtered.length;
    const off   = (parseInt(page) - 1) * parseInt(limit);
    const rows  = filtered.slice(off, off + parseInt(limit));

    res.json({
      houses: rows, total, table: 'housing_v3', ownerCol: 'player_name',
      page: parseInt(page), limit: parseInt(limit),
      allCount: searched.length, forSaleCount, lockedCount,
    });
  } catch (err) {
    console.error('[houses] GET error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/houses/:houseId
router.put('/:houseId', authMiddleware, requireAction('housing.edit'), async (req, res) => {
  const houseId = decodeURIComponent(req.params.houseId);
  const { player_name, player_identifier, locked, for_sale, sale_price, houseKeys } = req.body;

  try {
    const [[row]] = await db.query(
      `SELECT ownerInfo, salesInfo, locked AS cur_locked FROM housing_v3 WHERE BINARY houseId = ?`,
      [houseId]
    );
    if (!row) return res.status(404).json({ error: `House '${houseId}' not found` });

    let oi = {}, si = {};
    try { oi = JSON.parse(row.ownerInfo || '{}'); } catch {}
    try { si = JSON.parse(row.salesInfo || '{}'); } catch {}

    if (player_name       !== undefined) oi.name       = player_name;
    if (player_identifier !== undefined) oi.identifier = player_identifier;
    if (for_sale          !== undefined) si.forSale    = for_sale === 1 || for_sale === true;
    if (sale_price        !== undefined) si.salePrice  = sale_price;

    const newLocked    = locked    !== undefined ? locked : row.cur_locked;
    const newHouseKeys = houseKeys !== undefined ? JSON.stringify(houseKeys) : null;

    const sets = ['ownerInfo = ?', 'salesInfo = ?', 'locked = ?'];
    const vals = [JSON.stringify(oi), JSON.stringify(si), newLocked];
    if (newHouseKeys !== null) { sets.push('houseKeys = ?'); vals.push(newHouseKeys); }
    vals.push(houseId);

    await db.query(`UPDATE housing_v3 SET ${sets.join(', ')} WHERE BINARY houseId = ?`, vals);
    res.json({ ok: true });
  } catch (err) {
    console.error('[houses] PUT error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/houses/:houseId
router.delete('/:houseId', authMiddleware, requireAction('housing.delete'), async (req, res) => {
  const houseId = decodeURIComponent(req.params.houseId);

  try {
    const [[row]] = await db.query(
      `SELECT houseId FROM housing_v3 WHERE BINARY houseId = ?`, [houseId]
    );
    if (!row) return res.status(404).json({ error: `House '${houseId}' not found` });

    await db.query(`DELETE FROM housing_v3 WHERE BINARY houseId = ?`, [houseId]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[houses] DELETE error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
