const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `phones` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('phones'));


// GET /api/phones
router.get('/', authMiddleware, async (req, res) => {
  const { search = '', page = 1, limit = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const like = `%${search}%`;
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.phone_number, p.name, p.owner_id, p.is_setup, p.assigned, p.last_seen,
              CONCAT(u.firstname, ' ', u.lastname) AS owner_name,
              tw.username AS twitter_username, tw.verified AS twitter_verified,
              ig.username AS ig_username, ig.verified AS ig_verified,
              dc.username AS dc_username
       FROM phone_phones p
       LEFT JOIN users u ON u.identifier = p.owner_id
       LEFT JOIN phone_twitter_accounts tw ON tw.phone_number = p.phone_number
       LEFT JOIN phone_instagram_accounts ig ON ig.phone_number = p.phone_number
       LEFT JOIN phone_darkchat_accounts dc ON dc.phone_number = p.phone_number
       WHERE p.phone_number LIKE ? OR p.name LIKE ? OR p.owner_id LIKE ?
          OR CONCAT(u.firstname, ' ', u.lastname) LIKE ?
          OR tw.username LIKE ? OR ig.username LIKE ? OR dc.username LIKE ?
       ORDER BY p.last_seen DESC
       LIMIT ? OFFSET ?`,
      [like, like, like, like, like, like, like, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM phone_phones p
       LEFT JOIN users u ON u.identifier = p.owner_id
       LEFT JOIN phone_twitter_accounts tw ON tw.phone_number = p.phone_number
       LEFT JOIN phone_instagram_accounts ig ON ig.phone_number = p.phone_number
       LEFT JOIN phone_darkchat_accounts dc ON dc.phone_number = p.phone_number
       WHERE p.phone_number LIKE ? OR p.name LIKE ? OR p.owner_id LIKE ?
          OR CONCAT(u.firstname, ' ', u.lastname) LIKE ?
          OR tw.username LIKE ? OR ig.username LIKE ? OR dc.username LIKE ?`,
      [like, like, like, like, like, like, like]
    );
    res.json({ rows, total });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/phones/:phoneId
router.put('/:phoneId', authMiddleware, requireAction('phone.deviceEdit'), async (req, res) => {
  const { phone_number, name } = req.body;
  try {
    await db.query('UPDATE phone_phones SET phone_number = ?, name = ? WHERE id = ?',
      [phone_number, name, req.params.phoneId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/phones/:phoneId
router.delete('/:phoneId', authMiddleware, requireAction('phone.deviceDelete'), async (req, res) => {
  try {
    await db.query('DELETE FROM phone_phones WHERE id = ?', [req.params.phoneId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
