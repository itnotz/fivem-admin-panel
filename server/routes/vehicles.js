const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `vehicles` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('vehicles'));

// GET /stats — headline figures for the page's metric row. Declared before
// any parameterised route so 'stats' is never read as a path parameter.
// Source: owned_vehicles.
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const [[r]] = await db.query(
      `SELECT COUNT(*) total, SUM(stored=1) stored, SUM(impound=1) impounded, SUM(stolen=1) stolen FROM owned_vehicles`);
    res.json({ total: Number(r.total)||0, stored: Number(r.stored)||0, impounded: Number(r.impounded)||0, stolen: Number(r.stolen)||0 });
  } catch (err) {
    // A schema this panel does not have is not an error worth failing on.
    if (['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR','ER_BAD_DB_ERROR'].includes(err.code)) return res.json({ unavailable: true });
    res.status(500).json({ error: err.message });
  }
});


function parseVehicle(v) {
  return {
    plate:        v.plate,
    model:        v.model || null,
    owner:        v.owner,
    player_name:  v.player_name || null,
    identifier:   v.identifier  || null,
    stored:       v.stored,
    in_garage:    v.in_garage,
    type:         v.type || 'car',
    parking:      v.parking,
    impound:      v.impound,
    stolen:       v.stolen,
    mileage:      v.mileage,
    nickname:     v.nickname || null,
    last_accessed: v.last_accessed,
  };
}

// GET /api/vehicles?search=&status=all&page=1&limit=50
router.get('/', authMiddleware, async (req, res) => {
  const { search = '', status = 'all', page = 1, limit = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const like = `%${search}%`;

  const statusClauses = {
    stored:    '(ov.stored = 1 OR ov.in_garage = 1) AND ov.impound = 0',
    out:       'ov.stored = 0 AND ov.in_garage = 0 AND ov.impound = 0 AND ov.stolen = 0',
    impounded: 'ov.impound = 1',
    stolen:    'ov.stolen = 1',
  };
  const statusWhere = statusClauses[status] ? `AND (${statusClauses[status]})` : '';

  try {
    const [rows] = await db.query(
      `SELECT ov.owner, ov.plate, ov.model, ov.stored, ov.in_garage, ov.type,
              ov.parking, ov.impound, ov.mileage, ov.nickname, ov.stolen, ov.last_accessed,
              CONCAT(u.firstname, ' ', u.lastname) as player_name, u.identifier
       FROM owned_vehicles ov
       LEFT JOIN users u ON u.identifier = ov.owner
       WHERE (ov.plate LIKE ? OR ov.owner LIKE ?
          OR CONCAT(u.firstname, ' ', u.lastname) LIKE ?
          OR ov.nickname LIKE ?) ${statusWhere}
       ORDER BY ov.plate ASC
       LIMIT ? OFFSET ?`,
      [like, like, like, like, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM owned_vehicles ov
       LEFT JOIN users u ON u.identifier = ov.owner
       WHERE (ov.plate LIKE ? OR ov.owner LIKE ?
          OR CONCAT(u.firstname, ' ', u.lastname) LIKE ?
          OR ov.nickname LIKE ?) ${statusWhere}`,
      [like, like, like, like]
    );
    res.json({ vehicles: rows.map(parseVehicle), total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/vehicles/:plate/inventory
router.get('/:plate/inventory', authMiddleware, async (req, res) => {
  const plate = req.params.plate;
  try {
    const [[row]] = await db.query('SELECT trunk, glovebox FROM owned_vehicles WHERE plate = ?', [plate]);
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });
    let trunk = [], glovebox = [];
    try { trunk = typeof row.trunk === 'string' ? JSON.parse(row.trunk) : (row.trunk || []); } catch {}
    try { glovebox = typeof row.glovebox === 'string' ? JSON.parse(row.glovebox) : (row.glovebox || []); } catch {}
    if (!Array.isArray(trunk)) trunk = [];
    if (!Array.isArray(glovebox)) glovebox = [];
    res.json({ trunk, glovebox });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vehicles/:plate/inventory/:type/item
router.post('/:plate/inventory/:type/item', authMiddleware, requireAction('vehicle.storage'), async (req, res) => {
  const { plate, type } = req.params;
  if (type !== 'trunk' && type !== 'glovebox') return res.status(400).json({ error: 'type must be trunk or glovebox' });
  const { name, count, slot, weight, metadata } = req.body;
  if (!name || !count) return res.status(400).json({ error: 'name and count are required' });
  try {
    const [[row]] = await db.query(`SELECT \`${type}\` FROM owned_vehicles WHERE plate = ?`, [plate]);
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });
    let items = [];
    try { items = typeof row[type] === 'string' ? JSON.parse(row[type]) : (row[type] || []); } catch {}
    if (!Array.isArray(items)) items = [];
    const usedSlots = items.map(i => i.slot).filter(s => s !== undefined);
    const targetSlot = (slot !== undefined && slot !== null && slot !== '') ? parseInt(slot) : (usedSlots.length ? Math.max(...usedSlots) + 1 : 1);
    items = items.filter(i => i.slot !== targetSlot);
    const newItem = { name: String(name), count: parseInt(count), slot: targetSlot };
    if (weight) newItem.weight = parseFloat(weight);
    if (metadata && typeof metadata === 'object' && Object.keys(metadata).length) newItem.metadata = metadata;
    items.push(newItem);
    items.sort((a, b) => (a.slot ?? 999) - (b.slot ?? 999));
    await db.query(`UPDATE owned_vehicles SET \`${type}\` = ? WHERE plate = ?`, [JSON.stringify(items), plate]);
    res.json({ success: true, [type]: items, item: newItem });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/vehicles/:plate/inventory/:type/slot/:slot
router.delete('/:plate/inventory/:type/slot/:slot', authMiddleware, requireAction('vehicle.storage'), async (req, res) => {
  const { plate, type, slot } = req.params;
  if (type !== 'trunk' && type !== 'glovebox') return res.status(400).json({ error: 'type must be trunk or glovebox' });
  const slotNum = parseInt(slot);
  try {
    const [[row]] = await db.query(`SELECT \`${type}\` FROM owned_vehicles WHERE plate = ?`, [plate]);
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });
    let items = [];
    try { items = typeof row[type] === 'string' ? JSON.parse(row[type]) : (row[type] || []); } catch {}
    if (!Array.isArray(items)) items = [];
    items = items.filter(i => i.slot !== slotNum);
    await db.query(`UPDATE owned_vehicles SET \`${type}\` = ? WHERE plate = ?`, [JSON.stringify(items), plate]);
    res.json({ success: true, [type]: items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/vehicles/:plate
router.put('/:plate', authMiddleware, requireAction('vehicle.edit'), async (req, res) => {
  const oldPlate = req.params.plate;
  const { newPlate, type, stored, impound, nickname, owner } = req.body;
  const finalPlate = (newPlate || '').trim().toUpperCase() || oldPlate;

  try {
    const [[row]] = await db.query(
      `SELECT plate, type, stored, impound, vehicle, owner FROM owned_vehicles WHERE plate = ?`, [oldPlate]
    );
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });

    req.auditBefore = { plate: row.plate, type: row.type, stored: row.stored, impound: row.impound, owner: row.owner };

    let props = {};
    try { props = typeof row.vehicle === 'string' ? JSON.parse(row.vehicle) : row.vehicle || {}; } catch {}
    if (finalPlate !== oldPlate) props.plate = finalPlate;

    const finalOwner = owner !== undefined ? (owner || '').trim() || row.owner : row.owner;

    const sets = ['type=?', 'stored=?', 'impound=?', 'plate=?', 'vehicle=?', 'nickname=?', 'owner=?'];
    const vals = [type || null, stored ? 1 : 0, impound ? 1 : 0, finalPlate, JSON.stringify(props), nickname || null, finalOwner, oldPlate];

    await db.query(`UPDATE owned_vehicles SET ${sets.join(', ')} WHERE plate=?`, vals);
    res.json({ success: true, plate: finalPlate, owner: finalOwner });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vehicles
router.post('/', authMiddleware, requireAction('vehicle.add'), async (req, res) => {
  const { owner, plate, model, type, stored } = req.body;
  if (!owner || !plate) return res.status(400).json({ error: 'owner and plate are required' });
  const cleanPlate = plate.trim().toUpperCase();
  try {
    const [[existing]] = await db.query('SELECT plate FROM owned_vehicles WHERE plate = ?', [cleanPlate]);
    if (existing) return res.status(400).json({ error: 'Plate already exists' });
    const vehicleJson = JSON.stringify({ plate: cleanPlate, model: model || '' });
    await db.query(
      'INSERT INTO owned_vehicles (owner, plate, vehicle, stored, type) VALUES (?, ?, ?, ?, ?)',
      [owner, cleanPlate, vehicleJson, stored ? 1 : 0, type || 'car']
    );
    res.json({ success: true, plate: cleanPlate, owner, model: model || '', type: type || 'car', stored: stored ? 1 : 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/vehicles/:plate
router.delete('/:plate', authMiddleware, requireAction('vehicle.delete'), async (req, res) => {
  const { plate } = req.params;
  try {
    const [[row]] = await db.query('SELECT plate, owner FROM owned_vehicles WHERE plate = ?', [plate]);
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });
    req.auditBefore = { plate: row.plate, owner: row.owner };
    await db.query('DELETE FROM owned_vehicles WHERE plate = ?', [plate]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
