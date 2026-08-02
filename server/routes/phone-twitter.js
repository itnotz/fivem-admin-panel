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
    const where  = search ? 'WHERE username LIKE ? OR display_name LIKE ? OR phone_number LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
    const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM phone_twitter_accounts ${where}`, params);
    const [rows] = await db.query(
      `SELECT username, display_name, phone_number, follower_count, following_count, verified, private, date_joined
       FROM phone_twitter_accounts ${where}
       ORDER BY follower_count DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:username', authMiddleware, requireAction('phone.socialEdit'), async (req, res) => {
  const orig = decodeURIComponent(req.params.username);
  const { username, display_name, phone_number, follower_count, following_count, verified } = req.body;
  const priv = req.body.private;
  if (!username?.trim()) return res.status(400).json({ error: 'username required' });
  try {
    const [[row]] = await db.query('SELECT username FROM phone_twitter_accounts WHERE username = ?', [orig]);
    if (!row) return res.status(404).json({ error: 'Account not found' });
    req.auditBefore = { username: orig };
    await db.query(
      `UPDATE phone_twitter_accounts SET username=?, display_name=?, phone_number=?,
       follower_count=?, following_count=?, verified=?, private=? WHERE username=?`,
      [username.trim(), display_name || '', phone_number || null,
       follower_count || 0, following_count || 0,
       verified ? 1 : 0, priv ? 1 : 0, orig]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/tweets/:id', authMiddleware, requireAction('phone.socialEdit'), async (req, res) => {
  const id = req.params.id;
  const { content, like_count, reply_count, retweet_count } = req.body;
  try {
    const [[row]] = await db.query('SELECT id FROM phone_twitter_tweets WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Tweet not found' });
    req.auditBefore = { id };
    await db.query(
      'UPDATE phone_twitter_tweets SET content=?, like_count=?, reply_count=?, retweet_count=? WHERE id=?',
      [content ?? null, parseInt(like_count) || 0, parseInt(reply_count) || 0, parseInt(retweet_count) || 0, id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/tweets/:id', authMiddleware, requireAction('phone.socialDelete'), async (req, res) => {
  const id = req.params.id;
  try {
    const [[row]] = await db.query('SELECT id FROM phone_twitter_tweets WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Tweet not found' });
    req.auditBefore = { id };
    await db.query('DELETE FROM phone_twitter_tweets WHERE id=?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/tweets', authMiddleware, async (req, res) => {
  const search = req.query.search?.trim() || '';
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;
  try {
    const where  = search ? 'WHERE username LIKE ? OR content LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`] : [];
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM phone_twitter_tweets ${where}`, params
    );
    const [rows] = await db.query(
      `SELECT id, username, content, like_count, reply_count, retweet_count, timestamp FROM phone_twitter_tweets ${where} ORDER BY timestamp DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
