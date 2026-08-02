const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');
const router = express.Router();
// Every route in this router requires read access to the `phones` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('phones'));


router.get('/', authMiddleware, async (req, res) => {
  const search = req.query.search?.trim() || '';
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;
  try {
    const where  = search
      ? 'WHERE dc.username LIKE ? OR dc.phone_number LIKE ? OR u.firstname LIKE ? OR u.lastname LIKE ?'
      : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`] : [];

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total
       FROM phone_darkchat_accounts dc
       LEFT JOIN phone_phones pp ON pp.phone_number = dc.phone_number
       LEFT JOIN users u ON u.identifier = pp.owner_id
       ${where}`,
      params
    );

    const [rows] = await db.query(
      `SELECT dc.username, dc.phone_number, pp.owner_id,
              CONCAT(u.firstname, ' ', u.lastname) AS owner_name
       FROM phone_darkchat_accounts dc
       LEFT JOIN phone_phones pp ON pp.phone_number = dc.phone_number
       LEFT JOIN users u ON u.identifier = pp.owner_id
       ${where}
       ORDER BY dc.username ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:username', authMiddleware, requireAction('phone.socialEdit'), async (req, res) => {
  const orig = decodeURIComponent(req.params.username);
  const { username, phone_number } = req.body;
  if (!username?.trim()) return res.status(400).json({ error: 'username required' });
  try {
    const [[row]] = await db.query('SELECT username FROM phone_darkchat_accounts WHERE username = ?', [orig]);
    if (!row) return res.status(404).json({ error: 'Account not found' });
    req.auditBefore = { username: orig };
    await db.query(
      'UPDATE phone_darkchat_accounts SET username=?, phone_number=? WHERE username=?',
      [username.trim(), phone_number || null, orig]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/channels', authMiddleware, async (req, res) => {
  const search = req.query.search?.trim() || '';
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;
  try {
    const where  = search ? 'WHERE name LIKE ?' : '';
    const params = search ? [`%${search}%`] : [];
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM phone_darkchat_channels ${where}`, params
    );
    const [rows] = await db.query(
      `SELECT name, password FROM phone_darkchat_channels ${where} ORDER BY name ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/messages/:id', authMiddleware, requireAction('phone.messageEdit'), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  const { content } = req.body;
  try {
    const [[row]] = await db.query('SELECT id FROM phone_darkchat_messages WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Message not found' });
    req.auditBefore = { id };
    await db.query('UPDATE phone_darkchat_messages SET content=? WHERE id=?', [content ?? null, id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/messages/:id', authMiddleware, requireAction('phone.messageDelete'), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const [[row]] = await db.query('SELECT id FROM phone_darkchat_messages WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Message not found' });
    req.auditBefore = { id };
    await db.query('DELETE FROM phone_darkchat_messages WHERE id=?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/messages', authMiddleware, async (req, res) => {
  const search  = req.query.search?.trim() || '';
  const channel = req.query.channel?.trim() || '';
  const sender  = req.query.sender?.trim() || '';
  const page    = Math.max(1, parseInt(req.query.page) || 1);
  const limit   = Math.min(100, parseInt(req.query.limit) || 50);
  const offset  = (page - 1) * limit;
  try {
    const conds = []; const params = [];
    if (search)  { conds.push('(dm.content LIKE ? OR dm.sender LIKE ? OR dm.channel LIKE ?)'); params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    if (channel) { conds.push('dm.channel = ?'); params.push(channel); }
    if (sender)  { conds.push('dm.sender = ?'); params.push(sender); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM phone_darkchat_messages dm ${where}`, params
    );
    const [rows] = await db.query(
      `SELECT dm.id, dm.channel, dm.sender, dm.content, dm.timestamp,
              dca.username AS sender_dc_username,
              dca.phone_number AS sender_phone,
              COALESCE(
                (SELECT NULLIF(CONCAT(u.firstname, ' ', u.lastname), ' ')
                 FROM phone_phones pp JOIN users u ON u.identifier = pp.owner_id
                 WHERE pp.phone_number = dca.phone_number LIMIT 1),
                (SELECT NULLIF(CONCAT(u.firstname, ' ', u.lastname), ' ')
                 FROM users u WHERE u.phone_number = dca.phone_number LIMIT 1)
              ) AS sender_name,
              COALESCE(
                (SELECT pp.owner_id FROM phone_phones pp WHERE pp.phone_number = dca.phone_number LIMIT 1),
                (SELECT u.identifier FROM users u WHERE u.phone_number = dca.phone_number LIMIT 1)
              ) AS sender_identifier
       FROM phone_darkchat_messages dm
       LEFT JOIN phone_darkchat_accounts dca ON dca.username = dm.sender
       ${where}
       ORDER BY dm.timestamp DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
