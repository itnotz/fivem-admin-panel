const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');
const { tableExists, hasColumns, pickColumn } = require('../lib/schema');

const router = express.Router();
const canAccess = requirePage('activity');

/**
 * Unified player activity feed.
 *
 * This ESX schema has no single player-event log — nothing records connections,
 * kills or item movements. What it does have is a dozen tables that each stamp
 * a time against something a player did. This route UNIONs those into one
 * chronological feed so staff can answer "what happened around 21:40 last
 * Tuesday" without opening six pages.
 *
 * Every source is optional: `available()` checks the live schema first, and a
 * source whose table or timestamp column is missing is simply dropped. A server
 * without `vivum_invoices` still gets a working feed, just without invoices.
 *
 * Read-only by design — this router never writes.
 */

const SAFE_IDENT = /^[a-zA-Z0-9_]+$/;

// Every branch of the UNION must project these columns, in this order.
const COLUMNS = [
  'row_key', 'ts', 'category', 'char_identifier', 'char_name',
  'details', 'vehicle_plate', 'target_name', 'weapon', 'amount', 'location',
];

/**
 * Build one UNION branch. Anything not supplied is projected as NULL so all
 * branches stay column-compatible.
 */
function branch(fields) {
  return COLUMNS.map((c) => `${fields[c] ?? 'NULL'} AS ${c}`).join(', ');
}

/** Player display name from a joined `users` alias. */
const nameOf = (a) => `NULLIF(TRIM(CONCAT(COALESCE(${a}.firstname,''),' ',COALESCE(${a}.lastname,''))),'')`;

/**
 * Source definitions.
 *
 * available() → false drops the source silently.
 * build()     → { from, select, search, charCol, plateCol }
 *   search:   SQL expressions the free-text filter is applied across
 *   charCol:  expression the character filter compares against (null = source
 *             is excluded whenever a character filter is set)
 *   plateCol: same, for the vehicle filter
 */
const SOURCES = [
  {
    key: 'moderation',
    label: 'Moderation',
    available: () => hasColumns('sanctions', ['id', 'type', 'reason', 'issued_by', 'created_at', 'identifier']),
    build: () => ({
      from: `FROM sanctions s LEFT JOIN users u ON u.identifier = s.identifier`,
      select: branch({
        row_key: `CONCAT('sanction-', s.id)`,
        ts: 's.created_at',
        category: `'moderation'`,
        char_identifier: 's.identifier',
        char_name: nameOf('u'),
        details: `CONCAT(UPPER(s.type), ' by ', COALESCE(s.issued_by,'system'), ' — ', COALESCE(s.reason,'no reason given'))`,
      }),
      search: ['s.reason', 's.issued_by', 's.type', 's.identifier', nameOf('u')],
      charCol: 's.identifier',
      plateCol: null,
    }),
  },

  {
    key: 'report',
    label: 'Reports',
    // Forks disagree on who a report names: `reporter_identifier` here,
    // `player_identifier` elsewhere. Resolve rather than assume.
    available: async () => !!(await reportIdCol()),
    build: async () => {
      const idCol = await reportIdCol();
      const nameCol = (await safePick('apollo_reports', ['reporter_name', 'player_name'])) || idCol;
      const subject = await safePick('apollo_reports', ['subject', 'message', 'type']);
      return {
        from: `FROM apollo_reports r`,
        select: branch({
          row_key: `CONCAT('report-', r.id)`,
          ts: 'r.created_at',
          category: `'report'`,
          char_identifier: `r.\`${idCol}\``,
          char_name: `r.\`${nameCol}\``,
          details: `CONCAT('Report #', r.id${subject ? `, ': ', COALESCE(r.\`${subject}\`,'no subject')` : ''},
                      CASE WHEN r.closed_at IS NULL THEN ' — open'
                      ELSE CONCAT(' — closed by ', COALESCE(r.closed_by_name,'unknown')) END)`,
          target_name: `NULLIF(r.closed_by_name, '(Self-Closed)')`,
        }),
        search: [`r.\`${nameCol}\``, 'r.closed_by_name', `r.\`${idCol}\``, ...(subject ? [`r.\`${subject}\``] : [])],
        charCol: `r.\`${idCol}\``,
        plateCol: null,
      };
    },
  },

  {
    key: 'economy',
    label: 'Economy',
    available: () => hasColumns('billing', ['id', 'identifier', 'label', 'amount', 'date']),
    build: () => ({
      from: `FROM billing b LEFT JOIN users u ON u.identifier = b.identifier`,
      select: branch({
        row_key: `CONCAT('bill-', b.id)`,
        ts: 'b.date',
        category: `'economy'`,
        char_identifier: 'b.identifier',
        char_name: nameOf('u'),
        details: `CONCAT('Bill: ', COALESCE(b.label,'unlabelled'), ' from ', COALESCE(b.sender,'unknown'))`,
        // A bill is money owed by the player, so it reads as a negative movement.
        amount: '-b.amount',
      }),
      search: ['b.label', 'b.sender', 'b.identifier', nameOf('u')],
      charCol: 'b.identifier',
      plateCol: null,
    }),
  },

  {
    key: 'economy',
    label: 'Economy',
    available: () => hasColumns('vivum_invoices', ['id', 'recipient', 'amount', 'timestamp']),
    build: () => ({
      from: `FROM vivum_invoices vi LEFT JOIN users u ON u.identifier = vi.recipient`,
      select: branch({
        row_key: `CONCAT('invoice-', vi.id)`,
        ts: 'vi.timestamp',
        category: `'economy'`,
        char_identifier: 'vi.recipient',
        char_name: nameOf('u'),
        details: `CONCAT('Invoice: ', COALESCE(vi.summary,'no summary'), ' (', COALESCE(vi.status,'pending'), ')')`,
        amount: '-vi.amount',
      }),
      search: ['vi.summary', 'vi.sender', 'vi.recipient', nameOf('u')],
      charCol: 'vi.recipient',
      plateCol: null,
    }),
  },

  {
    key: 'staff',
    label: 'Staff Actions',
    available: () => hasColumns('staff_audit_logs', ['id', 'performed_by', 'action', 'created_at']),
    build: () => ({
      from: `FROM staff_audit_logs l LEFT JOIN users u ON u.identifier = l.target`,
      select: branch({
        row_key: `CONCAT('staff-', l.id)`,
        ts: 'l.created_at',
        category: `'staff'`,
        char_identifier: 'l.target',
        char_name: nameOf('u'),
        details: 'l.action',
        target_name: 'l.performed_by',
      }),
      search: ['l.action', 'l.performed_by', 'l.target', nameOf('u')],
      charCol: 'l.target',
      plateCol: null,
    }),
  },

  // ── Conditional sources: only present on installs that timestamp these rows ──
  {
    key: 'job',
    label: 'Jobs',
    available: async () => !!(await jobTs()),
    build: async () => {
      const ts = await jobTs();
      return {
        from: `FROM user_jobs j LEFT JOIN users u ON u.identifier = j.identifier`,
        select: branch({
          row_key: `CONCAT('job-', j.identifier, '-', j.job)`,
          ts: `j.\`${ts}\``,
          category: `'job'`,
          char_identifier: 'j.identifier',
          char_name: nameOf('u'),
          details: `CONCAT('Secondary job: ', j.job)`,
        }),
        search: ['j.job', 'j.identifier', nameOf('u')],
        charCol: 'j.identifier',
        plateCol: null,
      };
    },
  },

  {
    key: 'vehicle',
    label: 'Vehicles',
    available: async () => !!(await vehicleTs()),
    build: async () => {
      const ts = await vehicleTs();
      return {
        from: `FROM owned_vehicles ov LEFT JOIN users u ON u.identifier = ov.owner`,
        select: branch({
          row_key: `CONCAT('vehicle-', ov.plate)`,
          ts: `ov.\`${ts}\``,
          category: `'vehicle'`,
          char_identifier: 'ov.owner',
          char_name: nameOf('u'),
          details: `CONCAT('Vehicle registered: ', COALESCE(ov.vehicle, 'unknown model'))`,
          vehicle_plate: 'ov.plate',
        }),
        search: ['ov.plate', 'ov.owner', nameOf('u')],
        charCol: 'ov.owner',
        plateCol: 'ov.plate',
      };
    },
  },
];

/**
 * Timestamp-column probes for tables whose naming drifts between forks.
 * The name is interpolated into SQL, so even though it comes back from
 * information_schema it is re-checked against SAFE_IDENT before use.
 */
async function safePick(table, candidates) {
  const col = await pickColumn(table, candidates);
  return col && SAFE_IDENT.test(col) ? col : null;
}
const jobTs = () => safePick('user_jobs', ['created_at', 'date', 'timestamp', 'added_at']);
const vehicleTs = () => safePick('owned_vehicles', ['created_at', 'date', 'timestamp', 'bought_at', 'last_accessed']);

/** Whichever column apollo_reports uses to identify the player, if any. */
async function reportIdCol() {
  if (!(await hasColumns('apollo_reports', ['id', 'created_at']))) return null;
  return safePick('apollo_reports', ['reporter_identifier', 'player_identifier']);
}

/** Sources whose tables exist on this install, with their SQL resolved. */
async function activeSources() {
  const out = [];
  for (const src of SOURCES) {
    try {
      if (!(await src.available())) continue;
      const built = await src.build();
      out.push({ key: src.key, label: src.label, ...built });
    } catch {
      // A source that can't be inspected is simply not offered.
    }
  }
  return out;
}

/**
 * Assemble the UNION for the requested filters.
 * Returns { sql, params } for the row query, and a matching count query.
 */
function assemble(sources, { search, character, vehicle, category }) {
  const parts = [];
  const params = [];

  for (const src of sources) {
    if (category && src.key !== category) continue;
    if (character && !src.charCol) continue;   // source can't be attributed to a player
    if (vehicle && !src.plateCol) continue;    // source carries no plate

    const where = [];

    if (search) {
      const like = `%${search}%`;
      where.push(`(${src.search.map((c) => `${c} LIKE ?`).join(' OR ')})`);
      src.search.forEach(() => params.push(like));
    }
    if (character) { where.push(`${src.charCol} = ?`); params.push(character); }
    if (vehicle)   { where.push(`${src.plateCol} = ?`); params.push(vehicle); }

    parts.push(`SELECT ${src.select} ${src.from}${where.length ? ` WHERE ${where.join(' AND ')}` : ''}`);
  }

  if (!parts.length) return null;
  return { union: parts.join(' UNION ALL '), params };
}

// GET /api/activity/filters — dropdown options + the categories this install can supply
router.get('/filters', authMiddleware, canAccess, async (req, res) => {
  try {
    const sources = await activeSources();

    // Deduplicate: two sources can share a category (billing + vivum_invoices).
    const seen = new Set();
    const categories = [];
    for (const s of sources) {
      if (seen.has(s.key)) continue;
      seen.add(s.key);
      categories.push({ key: s.key, label: s.label });
    }

    let characters = [];
    if (await hasColumns('users', ['identifier', 'firstname', 'lastname'])) {
      const [rows] = await db.query(`
        SELECT identifier,
               NULLIF(TRIM(CONCAT(COALESCE(firstname,''),' ',COALESCE(lastname,''))),'') AS name
        FROM users
        WHERE firstname IS NOT NULL OR lastname IS NOT NULL
        ORDER BY lastname, firstname
        LIMIT 500
      `);
      characters = rows.filter((r) => r.name);
    }

    let vehicles = [];
    if (await hasColumns('owned_vehicles', ['plate'])) {
      const hasModel = await hasColumns('owned_vehicles', ['vehicle']);
      const [rows] = await db.query(`
        SELECT plate${hasModel ? ', vehicle AS label' : ", NULL AS label"}
        FROM owned_vehicles
        WHERE plate IS NOT NULL AND plate != ''
        ORDER BY plate
        LIMIT 500
      `);
      vehicles = rows;
    }

    res.json({ characters, vehicles, categories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/activity?search=&character=&vehicle=&category=&page=&limit=
router.get('/', authMiddleware, canAccess, async (req, res) => {
  const { search = '', character = '', vehicle = '', category = '' } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 25));
  const offset = (page - 1) * limit;

  try {
    const sources = await activeSources();
    if (!sources.length) {
      return res.json({ logs: [], total: 0, page, limit, sources: [] });
    }

    const built = assemble(sources, { search, character, vehicle, category });
    if (!built) return res.json({ logs: [], total: 0, page, limit, sources: sources.map((s) => s.key) });

    // Both queries carry the same `ts IS NOT NULL` filter so the pagination
    // total matches the rows actually returned.
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM (${built.union}) feed WHERE ts IS NOT NULL`,
      built.params
    );

    const [rows] = await db.query(
      `SELECT * FROM (${built.union}) feed
       WHERE ts IS NOT NULL
       ORDER BY ts DESC
       LIMIT ? OFFSET ?`,
      [...built.params, limit, offset]
    );

    res.json({
      logs: rows.map((r) => ({
        id: r.row_key,
        timestamp: r.ts,
        category: r.category,
        character: { name: r.char_name, identifier: r.char_identifier },
        details: r.details,
        vehicle_plate: r.vehicle_plate,
        target_name: r.target_name,
        weapon: r.weapon,
        amount: r.amount === null ? null : Number(r.amount),
        location: r.location,
      })),
      total: Number(total) || 0,
      page,
      limit,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
