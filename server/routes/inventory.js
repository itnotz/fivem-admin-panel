const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `inventory` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('inventory'));


function parseItems(raw) {
  try { return Array.isArray(raw) ? raw : JSON.parse(raw || '[]'); } catch { return []; }
}

// GET /api/inventory?search=&page=1&limit=50
router.get('/', authMiddleware, async (req, res) => {
  const { search = '', page = 1, limit = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const like = `%${search}%`;
  try {
    const [rows] = await db.query(
      `SELECT oi.owner, oi.name, oi.\`data\`, oi.lastupdated,
              CONCAT(u.firstname, ' ', u.lastname) as player_name, u.identifier
       FROM ox_inventory oi
       LEFT JOIN users u ON u.identifier = oi.owner
       WHERE oi.owner LIKE ? OR oi.name LIKE ?
          OR CONCAT(u.firstname, ' ', u.lastname) LIKE ?
       ORDER BY oi.lastupdated DESC
       LIMIT ? OFFSET ?`,
      [like, like, like, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM ox_inventory oi
       LEFT JOIN users u ON u.identifier = oi.owner
       WHERE oi.owner LIKE ? OR oi.name LIKE ?
          OR CONCAT(u.firstname, ' ', u.lastname) LIKE ?`,
      [like, like, like]
    );
    const inventories = rows.map(r => {
      const items = parseItems(r.data);
      return {
        owner: r.owner, name: r.name, lastupdated: r.lastupdated,
        item_count: items.length,
        player_name: r.player_name || null,
        identifier: r.identifier || null,
      };
    });
    res.json({ inventories, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/inventory/items?owner=&name= — fetch full item list for one inventory
router.get('/items', authMiddleware, async (req, res) => {
  const { owner, name } = req.query;
  if (!owner || !name) return res.status(400).json({ error: 'owner and name are required' });
  try {
    const [[row]] = await db.query(
      'SELECT `data` FROM ox_inventory WHERE owner = ? AND name = ?', [owner, name]
    );
    if (!row) return res.json([]);
    res.json(parseItems(row.data));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/inventory/items — save full item list for one inventory (bulk)
router.put('/items', authMiddleware, requireAction('item.edit'), async (req, res) => {
  const { owner, name, items } = req.body;
  if (!owner || !name) return res.status(400).json({ error: 'owner and name are required' });
  if (!Array.isArray(items)) return res.status(400).json({ error: 'items must be an array' });
  try {
    const [[existing]] = await db.query(
      'SELECT owner FROM ox_inventory WHERE owner = ? AND name = ?', [owner, name]
    );
    if (existing) {
      await db.query(
        'UPDATE ox_inventory SET `data` = ?, lastupdated = NOW() WHERE owner = ? AND name = ?',
        [JSON.stringify(items), owner, name]
      );
    } else {
      await db.query(
        'INSERT INTO ox_inventory (owner, name, `data`, lastupdated) VALUES (?, ?, ?, NOW())',
        [owner, name, JSON.stringify(items)]
      );
    }
    res.json({ success: true, count: items.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/inventory/owner — change owner and/or name of an inventory row
router.patch('/owner', authMiddleware, requireAction('item.edit'), async (req, res) => {
  const { owner, name, newOwner, newName } = req.body;
  if (!owner || !name) return res.status(400).json({ error: 'owner and name are required' });
  const targetOwner = newOwner || owner;
  const targetName  = newName  || name;
  if (targetOwner === owner && targetName === name) return res.json({ success: true });
  try {
    const [[existing]] = await db.query(
      'SELECT owner FROM ox_inventory WHERE owner = ? AND name = ?', [targetOwner, targetName]
    );
    if (existing) return res.status(409).json({ error: `Inventory "${targetName}" already exists for that owner` });
    await db.query(
      'UPDATE ox_inventory SET owner = ?, name = ? WHERE owner = ? AND name = ?',
      [targetOwner, targetName, owner, name]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/inventory — delete an entire inventory row
router.delete('/', authMiddleware, requireAction('item.edit'), async (req, res) => {
  const { owner, name } = req.query;
  if (!owner || !name) return res.status(400).json({ error: 'owner and name are required' });
  try {
    await db.query('DELETE FROM ox_inventory WHERE owner = ? AND name = ?', [owner, name]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
