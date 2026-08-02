const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');

const router = express.Router();
// Gated by the configurable `logs` page rather than a hardcoded role list, so
// the nav entry and the API agree. Today only management + owner hold `logs`,
// so this grants nobody new access — it just makes it editable in-panel.
const logsOnly = requirePage('logs');

// Ensure table exists
db.query(`
  CREATE TABLE IF NOT EXISTS staff_audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    performed_by VARCHAR(100) NOT NULL,
    action VARCHAR(255) NOT NULL,
    target VARCHAR(255),
    details TEXT,
    ip VARCHAR(60),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`).catch(err => console.error('Could not create staff_audit_logs table:', err));

const TYPE_CONDITIONS = {
  edit:   `(action LIKE 'Edited%')`,
  create: `(action LIKE 'Created%' OR action LIKE 'Added%')`,
  delete: `(action LIKE 'Deleted%' OR action LIKE 'Removed%')`,
  view:   `(action LIKE 'Viewed%' OR action LIKE 'Searched%')`,
  login:  `(action LIKE 'Staff login%')`,
};

// GET /api/logs?page=1&limit=50&search=&type=
router.get('/', authMiddleware, logsOnly, async (req, res) => {
  const { page = 1, limit = 50, search = '', type = '' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const like = `%${search}%`;
  const typeClause = TYPE_CONDITIONS[type] ? `AND ${TYPE_CONDITIONS[type]}` : '';
  try {
    const [rows] = await db.query(
      `SELECT l.id, l.performed_by, l.action, l.target, l.details, l.ip, l.created_at,
              CONCAT(u.firstname, ' ', u.lastname) AS target_name
       FROM staff_audit_logs l
       LEFT JOIN users u ON u.identifier = l.target
       WHERE (l.performed_by LIKE ? OR l.action LIKE ? OR l.target LIKE ?) ${typeClause}
       ORDER BY l.created_at DESC
       LIMIT ? OFFSET ?`,
      [like, like, like, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM staff_audit_logs l
       WHERE (l.performed_by LIKE ? OR l.action LIKE ? OR l.target LIKE ?) ${typeClause}`,
      [like, like, like]
    );
    res.json({ logs: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
