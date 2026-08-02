const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `jobs` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('jobs'));

// GET /stats — headline figures for the page's metric row. Declared before
// any parameterised route so 'stats' is never read as a path parameter.
// Source: addon_account_data.
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const [[r]] = await db.query(`SELECT COUNT(*) total, SUM(money) funds FROM addon_account_data`);
    res.json({ total: Number(r.total)||0, funds: Number(r.funds)||0 });
  } catch (err) {
    // A schema this panel does not have is not an error worth failing on.
    if (['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR','ER_BAD_DB_ERROR'].includes(err.code)) return res.json({ unavailable: true });
    res.status(500).json({ error: err.message });
  }
});


router.get('/', authMiddleware, async (req, res) => {
  const search = req.query.search?.trim() || '';
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;

  try {
    const where  = search ? 'WHERE a.account_name LIKE ? OR a.owner LIKE ? OR u.firstname LIKE ? OR u.lastname LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`] : [];

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM addon_account_data a LEFT JOIN users u ON u.identifier = a.owner ${where}`,
      params
    );

    const [rows] = await db.query(
      `SELECT a.id, a.account_name, a.money, a.owner,
              CONCAT(u.firstname, ' ', u.lastname) AS owner_name
       FROM addon_account_data a
       LEFT JOIN users u ON u.identifier = a.owner
       ${where}
       ORDER BY a.account_name ASC, a.id ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, requireAction('society.balance'), async (req, res) => {
  const id           = parseInt(req.params.id);
  const { account_name, money, owner } = req.body;
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  if (!account_name?.trim()) return res.status(400).json({ error: 'account_name required' });
  if (isNaN(parseInt(money))) return res.status(400).json({ error: 'money must be a number' });
  try {
    const [[row]] = await db.query('SELECT account_name, money, owner FROM addon_account_data WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Record not found' });
    req.auditBefore = { account_name: row.account_name, money: row.money, owner: row.owner };
    await db.query(
      'UPDATE addon_account_data SET account_name = ?, money = ?, owner = ? WHERE id = ?',
      [account_name.trim(), parseInt(money), owner?.trim() || null, id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
