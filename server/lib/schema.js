const db = require('../db');

/**
 * Cached schema introspection.
 *
 * The panel targets a mature ESX install, but no two servers carry the same set
 * of addon tables — one has `vivum_invoices`, another only `billing`; some log
 * player events, most don't. Reporting pages aggregate across many tables at
 * once, so a single missing table would otherwise take the whole page down.
 *
 * These helpers let a route ask "is this source available?" and silently drop
 * the ones that aren't, so a report degrades to the data that exists rather
 * than erroring out.
 *
 * The map is read once and cached for TTL_MS — schemas don't change at runtime,
 * but a cache that never expires would need a restart after a migration.
 */

const TTL_MS = 5 * 60 * 1000;

let cache = null;        // Map<tableName, Set<columnName>>
let cachedAt = 0;
let inflight = null;     // de-dupes concurrent first loads

async function loadMap() {
  const [rows] = await db.query(`
    SELECT c.TABLE_NAME AS tableName, c.COLUMN_NAME AS columnName
    FROM information_schema.COLUMNS c
    INNER JOIN information_schema.TABLES t
      ON t.TABLE_NAME = c.TABLE_NAME AND t.TABLE_SCHEMA = c.TABLE_SCHEMA
    WHERE c.TABLE_SCHEMA = DATABASE()
      AND t.TABLE_TYPE = 'BASE TABLE'
  `);

  const map = new Map();
  for (const row of rows) {
    // mysql2 casing can vary by server config — accept either form.
    const t = row.tableName || row.TABLE_NAME;
    const c = row.columnName || row.COLUMN_NAME;
    if (!t || !c) continue;
    if (!map.has(t)) map.set(t, new Set());
    map.get(t).add(c);
  }
  return map;
}

/** The full table→columns map, cached. */
async function getSchema() {
  if (cache && Date.now() - cachedAt < TTL_MS) return cache;
  if (inflight) return inflight;

  inflight = loadMap()
    .then((map) => {
      cache = map;
      cachedAt = Date.now();
      return map;
    })
    .finally(() => { inflight = null; });

  return inflight;
}

/** Does this table exist in the connected schema? */
async function tableExists(table) {
  return (await getSchema()).has(table);
}

/** Column names of a table as an array (empty if the table is absent). */
async function columnsOf(table) {
  const cols = (await getSchema()).get(table);
  return cols ? [...cols] : [];
}

/** Does `table` exist AND carry every column in `cols`? */
async function hasColumns(table, cols = []) {
  const set = (await getSchema()).get(table);
  if (!set) return false;
  return cols.every((c) => set.has(c));
}

/**
 * First column from `candidates` that exists on `table`, else null.
 * Lets a route cope with naming drift between forks (created_at vs date vs time).
 */
async function pickColumn(table, candidates = []) {
  const set = (await getSchema()).get(table);
  if (!set) return null;
  return candidates.find((c) => set.has(c)) || null;
}

/** Drop the cache — call after a migration without restarting the process. */
function invalidate() {
  cache = null;
  cachedAt = 0;
}

module.exports = { getSchema, tableExists, columnsOf, hasColumns, pickColumn, invalidate };
