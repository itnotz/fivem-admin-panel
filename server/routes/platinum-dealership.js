const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');
const router = express.Router();
// Every route in this router requires read access to the `vehicle-catalog` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('vehicle-catalog'));


router.get('/categories', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT name, label FROM svehicle_categories1 ORDER BY label ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/categories', authMiddleware, requireAction('catalog.categoryEdit'), async (req, res) => {
  const { name, label } = req.body;
  if (!name?.trim() || !label?.trim()) return res.status(400).json({ error: 'name and label are required' });
  try {
    await db.query('INSERT INTO svehicle_categories1 (name, label) VALUES (?, ?)', [name.trim(), label.trim()]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/categories/:name', authMiddleware, requireAction('catalog.categoryEdit'), async (req, res) => {
  const orig = decodeURIComponent(req.params.name);
  const { name, label } = req.body;
  if (!name?.trim() || !label?.trim()) return res.status(400).json({ error: 'name and label are required' });
  try {
    const [[row]] = await db.query('SELECT name FROM svehicle_categories1 WHERE name = ?', [orig]);
    if (!row) return res.status(404).json({ error: 'Category not found' });
    req.auditBefore = { name: orig };
    await db.query('UPDATE svehicle_categories1 SET name=?, label=? WHERE name=?', [name.trim(), label.trim(), orig]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/categories/:name', authMiddleware, requireAction('catalog.categoryDelete'), async (req, res) => {
  const name = decodeURIComponent(req.params.name);
  try {
    const [[row]] = await db.query('SELECT name FROM svehicle_categories1 WHERE name = ?', [name]);
    if (!row) return res.status(404).json({ error: 'Category not found' });
    req.auditBefore = { name };
    await db.query('DELETE FROM svehicle_categories1 WHERE name = ?', [name]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/', authMiddleware, async (req, res) => {
  const search   = req.query.search?.trim() || '';
  const category = req.query.category?.trim() || '';
  const page     = Math.max(1, parseInt(req.query.page) || 1);
  const limit    = Math.min(100, parseInt(req.query.limit) || 50);
  const offset   = (page - 1) * limit;
  try {
    const where = []; const params = [];
    if (search)   { where.push('(v.name LIKE ? OR v.model LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
    if (category) { where.push('v.category = ?'); params.push(category); }
    const whereStr = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM svehicles1 v ${whereStr}`, params
    );
    const [rows] = await db.query(
      `SELECT v.name, v.model, v.price, v.category,
              COALESCE(c.label, v.category) AS category_label
       FROM svehicles1 v
       LEFT JOIN svehicle_categories1 c ON c.name = v.category
       ${whereStr}
       ORDER BY v.category ASC, v.name ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authMiddleware, requireAction('catalog.modelEdit'), async (req, res) => {
  const { name, model, price, category } = req.body;
  if (!name?.trim() || !model?.trim()) return res.status(400).json({ error: 'name and model are required' });
  try {
    await db.query(
      'INSERT INTO svehicles1 (name, model, price, category) VALUES (?, ?, ?, ?)',
      [name.trim(), model.trim(), parseInt(price) || 0, category || null]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:model', authMiddleware, requireAction('catalog.modelEdit'), async (req, res) => {
  const origModel = decodeURIComponent(req.params.model);
  const { name, model: newModel, price, category } = req.body;
  try {
    const [[row]] = await db.query('SELECT model FROM svehicles1 WHERE model = ?', [origModel]);
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });
    req.auditBefore = { model: origModel };
    await db.query(
      'UPDATE svehicles1 SET name=?, model=?, price=?, category=? WHERE model=?',
      [name.trim(), (newModel || origModel).trim(), parseInt(price) || 0, category || null, origModel]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:model', authMiddleware, requireAction('catalog.modelDelete'), async (req, res) => {
  const model = decodeURIComponent(req.params.model);
  try {
    const [[row]] = await db.query('SELECT model FROM svehicles1 WHERE model = ?', [model]);
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });
    req.auditBefore = { model };
    await db.query('DELETE FROM svehicles1 WHERE model = ?', [model]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
