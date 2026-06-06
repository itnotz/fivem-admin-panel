const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');
const sqlOnly = requirePage('sql-browser');

const router = express.Router();

const SAFE_NAME = /^[a-zA-Z0-9_]+$/;

// GET /api/sql-browser/tables
router.get('/tables', authMiddleware, sqlOnly, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT table_name AS name,
              IFNULL(table_rows, 0) AS row_count,
              IFNULL(data_length + index_length, 0) AS size_bytes
       FROM information_schema.tables
       WHERE table_schema = DATABASE()
       ORDER BY table_name`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sql-browser/table/:name?page=1&limit=50&search=&col=
router.get('/table/:name', authMiddleware, sqlOnly, async (req, res) => {
  const { name } = req.params;
  if (!SAFE_NAME.test(name)) return res.status(400).json({ error: 'Invalid table name' });

  const { page = 1, limit = 50, search = '', col = '' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const [columns] = await db.query(`DESCRIBE \`${name}\``);

    let where = '';
    let params = [];
    if (search && col) {
      if (!SAFE_NAME.test(col)) return res.status(400).json({ error: 'Invalid column name' });
      where = `WHERE \`${col}\` LIKE ?`;
      params = [`%${search}%`];
    }

    const [rows] = await db.query(
      `SELECT * FROM \`${name}\` ${where} LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM \`${name}\` ${where}`,
      params
    );

    res.json({ columns, rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/sql-browser/table/:name/row — safe single-row update by PK
router.put('/table/:name/row', authMiddleware, sqlOnly, async (req, res) => {
  const { name } = req.params;
  if (!SAFE_NAME.test(name)) return res.status(400).json({ error: 'Invalid table name' });

  const { pk, pkVal, field, value } = req.body;
  if (!pk || !field || !SAFE_NAME.test(pk) || !SAFE_NAME.test(field)) {
    return res.status(400).json({ error: 'Invalid pk or field' });
  }

  try {
    await db.query(
      `UPDATE \`${name}\` SET \`${field}\` = ? WHERE \`${pk}\` = ?`,
      [value, pkVal]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
