const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, logDirect } = require('../middleware');
const router = express.Router();

// query-runner is a privileged page: without this every authenticated staff
// member (including read-only roles) could read the entire database
const queryOnly = requirePage('query-runner');

// All saved queries â€” SQL is server-side only, never sent to client
const SAVED_QUERIES = {
  duplicate_plates: {
    title: 'Duplicate Plates',
    sql: `SELECT plate, COUNT(*) AS occurrences FROM owned_vehicles GROUP BY plate HAVING COUNT(*) > 1 ORDER BY occurrences DESC LIMIT 200`,
  },
  orphaned_vehicles: {
    title: 'Orphaned Vehicles',
    sql: `SELECT ov.plate, ov.model, ov.owner FROM owned_vehicles ov WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.identifier = ov.owner) ORDER BY ov.owner LIMIT 200`,
  },
  missing_names: {
    title: 'Missing Character Names',
    sql: `SELECT identifier, firstname, lastname, last_seen FROM users WHERE firstname IS NULL OR firstname = '' OR lastname IS NULL OR lastname = '' LIMIT 200`,
  },
  orphaned_phones: {
    title: 'Orphaned Phone Records',
    sql: `SELECT pp.phone_number, pp.owner_id FROM phone_phones pp WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.identifier = pp.owner_id) LIMIT 200`,
  },
  invalid_housing: {
    title: 'Invalid Housing Owners',
    sql: `SELECT houseId, houseInfo, ownerInfo FROM housing_v3 WHERE ownerInfo IS NULL OR ownerInfo = '' OR ownerInfo = 'null' LIMIT 100`,
  },
  high_balances: {
    title: 'High Bank Balances',
    sql: `SELECT identifier, CONCAT(firstname, ' ', lastname) AS name,
                CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(accounts, '$.bank')), '0') AS SIGNED) AS bank_balance,
                CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(accounts, '$.money')), '0') AS SIGNED) AS cash
          FROM users WHERE accounts IS NOT NULL
            AND CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(accounts, '$.bank')), '0') AS SIGNED) > 300000000
          ORDER BY bank_balance DESC LIMIT 100`,
  },
  shared_discord: {
    title: 'Shared Discord IDs',
    sql: `SELECT SUBSTRING(identifier, LOCATE(':', identifier) + 1) AS license,
                COUNT(*) AS character_count,
                GROUP_CONCAT(identifier ORDER BY identifier SEPARATOR ', ') AS identifiers
          FROM users
          GROUP BY license
          HAVING COUNT(*) > 2
          ORDER BY character_count DESC LIMIT 50`,
  },
  phones_without_owners: {
    title: 'Phones Without Owners',
    sql: `SELECT pp.phone_number, pp.owner_id FROM phone_phones pp
          LEFT JOIN users u ON u.identifier = pp.owner_id
          WHERE u.identifier IS NULL LIMIT 200`,
  },
  properties_for_sale: {
    title: 'Properties For Sale',
    sql: `SELECT houseId,
                JSON_UNQUOTE(JSON_EXTRACT(houseInfo, '$.streetName')) AS street_name,
                ownerInfo
          FROM housing_v3
          WHERE JSON_EXTRACT(houseInfo, '$.forSale') = true
             OR JSON_EXTRACT(houseInfo, '$.forsale') = 1
          LIMIT 100`,
  },
  invalid_json: {
    title: 'Invalid JSON Records',
    sql: `SELECT identifier, CONCAT(firstname, ' ', lastname) AS name
          FROM users
          WHERE (accounts IS NOT NULL AND JSON_VALID(accounts) = 0)
             OR (metadata IS NOT NULL AND JSON_VALID(metadata) = 0)
          LIMIT 100`,
  },
  vehicles_by_identifier: {
    title: 'Vehicles By Identifier',
    sql: `SELECT ov.owner, CONCAT(u.firstname, ' ', u.lastname) AS character_name,
                COUNT(*) AS vehicle_count
          FROM owned_vehicles ov
          LEFT JOIN users u ON u.identifier = ov.owner
          GROUP BY ov.owner, character_name
          ORDER BY vehicle_count DESC LIMIT 100`,
  },
};

// Only SELECT, SHOW, EXPLAIN, DESCRIBE are permitted in the custom runner
function validateSQL(sql) {
  const upper = sql.trim().toUpperCase();
  const ALLOWED = ['SELECT', 'SHOW', 'EXPLAIN', 'DESCRIBE'];
  const BLOCKED  = ['DROP ', 'TRUNCATE ', 'DELETE ', 'INSERT ', 'UPDATE ', 'ALTER ', 'CREATE ', 'GRANT ', 'REVOKE ', 'EXEC ', 'CALL '];
  // a plain SELECT can still touch the filesystem if the MySQL user has FILE
  const FILE_OPS = ['OUTFILE', 'DUMPFILE', 'LOAD_FILE', 'LOAD DATA'];
  if (!ALLOWED.some(kw => upper.startsWith(kw))) return 'Only SELECT, SHOW, EXPLAIN, and DESCRIBE queries are permitted.';
  if (BLOCKED.some(kw => upper.includes(kw)))    return 'Destructive keywords detected. Use the SQL Browser for write operations.';
  if (FILE_OPS.some(kw => upper.includes(kw)))   return 'File system operations are not permitted.';
  return null;
}

// GET /api/query-runner/saved â€” returns metadata only, no SQL
router.get('/saved', authMiddleware, queryOnly, (req, res) => {
  res.json(Object.keys(SAVED_QUERIES).map(key => ({ key, title: SAVED_QUERIES[key].title })));
});

// POST /api/query-runner/saved/:key â€” run a saved query
router.post('/saved/:key', authMiddleware, queryOnly, async (req, res) => {
  const q = SAVED_QUERIES[req.params.key];
  if (!q) return res.status(404).json({ error: 'Saved query not found.' });

  const start = Date.now();
  try {
    const [rows] = await db.query(q.sql);
    logDirect(req.user?.username || '?', `Query Runner: ${q.title}`, null, { rows: rows.length }, req.ip);
    res.json({ title: q.title, rows, rowCount: rows.length, execMs: Date.now() - start, ranAt: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/query-runner/custom â€” run a validated custom SELECT query
router.post('/custom', authMiddleware, queryOnly, async (req, res) => {
  const { sql } = req.body || {};
  if (!sql?.trim()) return res.status(400).json({ error: 'No SQL provided.' });

  const err = validateSQL(sql);
  if (err) return res.status(403).json({ error: err });

  const start = Date.now();
  try {
    const [rows] = await db.query(sql);
    const preview = sql.trim().replace(/\s+/g, ' ').slice(0, 80);
    logDirect(req.user?.username || '?', `Query Runner: Custom: ${preview}`, null, { rows: rows.length }, req.ip);
    res.json({ title: 'Custom Query', rows: rows.slice(0, 500), rowCount: rows.length, execMs: Date.now() - start, ranAt: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/query-runner/history â€” recent runs from audit logs
router.get('/history', authMiddleware, queryOnly, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT performed_by, action, details, created_at FROM staff_audit_logs WHERE action LIKE 'Query Runner:%' ORDER BY created_at DESC LIMIT 30`
    );
    res.json(rows.map(r => {
      let rowCount = null;
      try { const d = JSON.parse(r.details || '{}'); rowCount = d.rows ?? null; } catch {}
      const label = r.action.replace('Query Runner: Custom: ', 'Custom: ').replace('Query Runner: ', '');
      return { staff: r.performed_by, label, rowCount, at: r.created_at };
    }));
  } catch {
    res.json([]);
  }
});

module.exports = router;
