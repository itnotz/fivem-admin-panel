const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');
const router = express.Router();
// Every route in this router requires read access to the `phones` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('phones'));


function nameSubquery(phoneCol) {
  return `
    COALESCE(
      (SELECT NULLIF(CONCAT(u.firstname, ' ', u.lastname), ' ')
       FROM phone_phones pp JOIN users u ON u.identifier = pp.owner_id
       WHERE pp.phone_number = ${phoneCol} LIMIT 1),
      (SELECT NULLIF(CONCAT(u.firstname, ' ', u.lastname), ' ')
       FROM users u WHERE u.phone_number = ${phoneCol} LIMIT 1)
    )
  `;
}

router.get('/', authMiddleware, async (req, res) => {
  const search = req.query.search?.trim() || '';
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;
  try {
    const where  = search ? 'WHERE pc.caller LIKE ? OR pc.callee LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`] : [];

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM phone_phone_calls pc ${where}`, params
    );

    const [rows] = await db.query(
      `SELECT pc.id, pc.caller, pc.callee, pc.duration, pc.answered, pc.hide_caller_id, pc.timestamp,
              ${nameSubquery('pc.caller')} AS caller_name,
              ${nameSubquery('pc.callee')} AS callee_name
       FROM phone_phone_calls pc
       ${where}
       ORDER BY pc.timestamp DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
