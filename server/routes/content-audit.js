const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');

const router = express.Router();
const canAccess = requirePage('content-audit');

const SAFE_NAME = /^[a-zA-Z0-9_]+$/;

// Fetch text columns grouped by table — uses explicit camelCase aliases to avoid mysql2 alias quirks
async function getTextColumnMap() {
  const [rows] = await db.query(`
    SELECT
      c.TABLE_NAME  AS tableName,
      c.COLUMN_NAME AS columnName
    FROM information_schema.COLUMNS c
    INNER JOIN information_schema.TABLES t
      ON t.TABLE_NAME   = c.TABLE_NAME
      AND t.TABLE_SCHEMA = c.TABLE_SCHEMA
    WHERE c.TABLE_SCHEMA = DATABASE()
      AND t.TABLE_TYPE   = 'BASE TABLE'
      AND c.DATA_TYPE IN (
        'varchar','text','longtext','mediumtext','tinytext',
        'char','json','enum','set'
      )
    ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION
  `);

  const map = new Map();
  for (const row of rows) {
    const t = row.tableName || row.TABLE_NAME || row.TABLENAME;
    const c = row.columnName || row.COLUMN_NAME || row.COLUMNNAME;
    if (!t || !c) continue;
    if (!map.has(t)) map.set(t, []);
    map.get(t).push(c);
  }
  return map;
}

// GET /api/content-audit/tables
router.get('/tables', authMiddleware, canAccess, async (req, res) => {
  try {
    const map = await getTextColumnMap();
    const out = {};
    for (const [table, cols] of map) out[table] = cols;
    res.json(out);
  } catch (err) {
    console.error('[content-audit] tables error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/content-audit/search
// body: { terms: string[], selections: [{ table, columns }] }
router.post('/search', authMiddleware, canAccess, async (req, res) => {
  const { terms = [], selections = [] } = req.body;
  if (!terms.length) return res.status(400).json({ error: 'Provide at least one search term' });
  if (!selections.length) return res.status(400).json({ error: 'Select at least one table' });

  const valid = await getTextColumnMap().catch(() => new Map());
  const sanitised = [];
  for (const { table, columns } of selections) {
    if (!SAFE_NAME.test(table) || !valid.has(table)) continue;
    const validCols = (columns || []).filter(c => SAFE_NAME.test(c) && valid.get(table).includes(c));
    if (validCols.length) sanitised.push({ table, columns: validCols });
  }
  if (!sanitised.length) return res.status(400).json({ error: 'No valid table/column combinations' });

  const cleanTerms = [...new Set(terms.map(t => t.trim()).filter(Boolean))];
  const results = [];

  for (const { table, columns } of sanitised) {
    const clauseParts = [];
    const params = [];
    for (const col of columns) {
      const likes = cleanTerms.map(() => `\`${col}\` LIKE ?`).join(' OR ');
      clauseParts.push(`(${likes})`);
      cleanTerms.forEach(t => params.push(`%${t}%`));
    }
    const where = clauseParts.join(' OR ');
    try {
      const [rows] = await db.query(`SELECT * FROM \`${table}\` WHERE ${where} LIMIT 500`, params);
      results.push({ table, searchedColumns: columns, count: rows.length, capped: rows.length === 500, rows });
    } catch (err) {
      results.push({ table, searchedColumns: columns, count: 0, rows: [], error: err.message });
    }
  }

  res.json({
    terms: cleanTerms,
    results,
    totalMatches: results.reduce((s, r) => s + r.count, 0),
    scannedAt: new Date().toISOString(),
  });
});

// POST /api/content-audit/apply-fix
// body: { table, column, newValue, pkColumn, pkValue }
// UPDATE or DELETE a flagged row
router.post('/apply-fix', authMiddleware, canAccess, async (req, res) => {
  const { table, column, newValue, pkColumn, pkValue } = req.body;
  if (!table || !pkColumn || pkValue === undefined) {
    return res.status(400).json({ error: 'table, pkColumn and pkValue are required' });
  }

  const valid = await getTextColumnMap().catch(() => new Map());
  if (!SAFE_NAME.test(table) || !valid.has(table)) return res.status(400).json({ error: 'Invalid table' });
  if (column && !SAFE_NAME.test(column)) return res.status(400).json({ error: 'Invalid column' });
  if (!SAFE_NAME.test(pkColumn)) return res.status(400).json({ error: 'Invalid pkColumn' });

  try {
    if (newValue === null) {
      await db.query(`DELETE FROM \`${table}\` WHERE \`${pkColumn}\` = ?`, [pkValue]);
      res.json({ deleted: true });
    } else {
      await db.query(`UPDATE \`${table}\` SET \`${column}\` = ? WHERE \`${pkColumn}\` = ?`, [newValue, pkValue]);
      res.json({ updated: true });
    }
  } catch (err) {
    console.error('[content-audit] apply-fix error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
