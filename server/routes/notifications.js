const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');

const router = express.Router();

// Create tables on startup
;(async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS staff_notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        priority ENUM('info','warning','urgent') DEFAULT 'info',
        created_by VARCHAR(100) NOT NULL,
        target_type ENUM('all','role','user') DEFAULT 'all',
        target_value VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.query(`
      CREATE TABLE IF NOT EXISTS staff_notification_reads (
        notification_id INT NOT NULL,
        username VARCHAR(100) NOT NULL,
        PRIMARY KEY (notification_id, username)
      )
    `);
  } catch (e) {
    console.error('[notifications] table init error:', e.message);
  }
})();

// Determine if a notification is visible to a user given their role
function isVisible(notif, username, role) {
  if (notif.target_type === 'all') return true;
  if (notif.target_type === 'role') return notif.target_value === role;
  if (notif.target_type === 'user') return notif.target_value === username;
  return false;
}

// GET /api/notifications — fetch notifications for the current user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT n.*, r.username IS NOT NULL AS is_read
       FROM staff_notifications n
       LEFT JOIN staff_notification_reads r
         ON r.notification_id = n.id AND r.username = ?
       ORDER BY n.created_at DESC
       LIMIT 100`,
      [req.user.username]
    );
    const visible = rows.filter(n => isVisible(n, req.user.username, req.user.role));
    res.json(visible);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/notifications — create notification
router.post('/', authMiddleware, requirePage('notifications'), async (req, res) => {
  const { title, message, priority = 'info', target_type = 'all', target_value = null } = req.body;
  if (!title || !message) return res.status(400).json({ error: 'title and message required' });
  try {
    const [result] = await db.query(
      `INSERT INTO staff_notifications (title, message, priority, created_by, target_type, target_value)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [title, message, priority, req.user.username, target_type, target_value || null]
    );
    res.json({ id: result.insertId, title, message, priority, target_type, target_value, created_by: req.user.username });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', authMiddleware, async (req, res) => {
  try {
    await db.query(
      `INSERT IGNORE INTO staff_notification_reads (notification_id, username) VALUES (?, ?)`,
      [req.params.id, req.user.username]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id FROM staff_notifications');
    for (const row of rows) {
      await db.query(
        'INSERT IGNORE INTO staff_notification_reads (notification_id, username) VALUES (?, ?)',
        [row.id, req.user.username]
      );
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/notifications/:id
router.delete('/:id', authMiddleware, requirePage('notifications'), async (req, res) => {
  try {
    await db.query('DELETE FROM staff_notification_reads WHERE notification_id = ?', [req.params.id]);
    await db.query('DELETE FROM staff_notifications WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
