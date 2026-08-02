const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `vehicle-catalog` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('vehicle-catalog'));

// GET /stats — headline figures for the page's metric row. Declared before
// any parameterised route so 'stats' is never read as a path parameter.
// Source: vehicles (the catalog table, not owned_vehicles).
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const [[r]] = await db.query(`SELECT COUNT(*) total, COUNT(DISTINCT category) categories FROM vehicles`);
    res.json({ total: Number(r.total)||0, categories: Number(r.categories)||0 });
  } catch (err) {
    // A schema this panel does not have is not an error worth failing on.
    if (['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR','ER_BAD_DB_ERROR'].includes(err.code)) return res.json({ unavailable: true });
    res.status(500).json({ error: err.message });
  }
});


// GET /api/vehicle-catalog?search=&category=&page=1&limit=50
router.get('/', authMiddleware, async (req, res) => {
  const { search = '', category = '', page = 1, limit = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  try {
    const where = [];
    const params = [];
    if (search)   { where.push('(name LIKE ? OR model LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
    if (category) { where.push('category = ?'); params.push(category); }
    const whereStr = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const [rows] = await db.query(
      `SELECT name, model, price, category FROM vehicles ${whereStr} ORDER BY category, name LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM vehicles ${whereStr}`,
      params
    );
    const [catRows] = await db.query(
      'SELECT DISTINCT category FROM vehicles WHERE category IS NOT NULL AND category != \'\' ORDER BY category'
    );
    res.json({ vehicles: rows, total, categories: catRows.map(r => r.category) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vehicle-catalog
router.post('/', authMiddleware, requireAction('catalog.modelEdit'), async (req, res) => {
  const { name, model, price, category } = req.body;
  if (!name || !model) return res.status(400).json({ error: 'name and model are required' });
  try {
    await db.query(
      'INSERT INTO vehicles (name, model, price, category) VALUES (?, ?, ?, ?)',
      [name.trim(), model.trim().toLowerCase(), parseInt(price) || 0, category || null]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/vehicle-catalog/:model
router.put('/:model', authMiddleware, requireAction('catalog.modelEdit'), async (req, res) => {
  const oldModel = req.params.model;
  const { name, price, category, model: newModel } = req.body;
  try {
    await db.query(
      'UPDATE vehicles SET name=?, price=?, category=?, model=? WHERE model=?',
      [name.trim(), parseInt(price) || 0, category || null, (newModel || oldModel).trim().toLowerCase(), oldModel]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/vehicle-catalog/:model
router.delete('/:model', authMiddleware, requireAction('catalog.modelDelete'), async (req, res) => {
  try {
    await db.query('DELETE FROM vehicles WHERE model=?', [req.params.model]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
