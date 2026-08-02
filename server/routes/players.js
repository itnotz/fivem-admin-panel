const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction, hasAction } = require('../middleware');
const { hasColumns, pickColumn } = require('../lib/schema');

const router = express.Router();
// Every route in this router requires read access to the `players` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('players'));


// GET /api/players/stats
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM users');
    const [[{ admins }]] = await db.query("SELECT COUNT(*) as admins FROM users WHERE `group` IN ('admin','superadmin','management')");
    const [[{ flagged }]] = await db.query(`
      SELECT COUNT(DISTINCT u.identifier) as flagged FROM users u
      INNER JOIN flagged_users f ON f.license = CONCAT('license:', SUBSTRING(u.identifier, LOCATE(':', u.identifier)+1))
      WHERE f.flagged > 0`);
    const [[{ recently_active }]] = await db.query("SELECT COUNT(*) as recently_active FROM users WHERE last_seen >= DATE_SUB(NOW(), INTERVAL 7 DAY)");
    const [[{ active }]] = await db.query("SELECT COUNT(*) as active FROM users WHERE last_seen >= DATE_SUB(NOW(), INTERVAL 24 HOUR)");
    res.json({ total, admins, flagged, recently_active, active });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players?search=&page=1&limit=25&role=&filter=&sort=name
router.get('/', authMiddleware, async (req, res) => {
  const { search = '', page = 1, limit = 25, role = '', filter = '', sort = 'name' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const like = `%${search}%`;

  const conditions = ['(CONCAT(u.firstname, \' \', u.lastname) LIKE ? OR u.identifier LIKE ?)'];
  const params = [like, like];

  if (role === 'admin')      conditions.push("u.`group` IN ('admin','superadmin','management')");
  else if (role === 'user')  conditions.push("u.`group` NOT IN ('admin','superadmin','management')");

  if (filter === 'admins')   conditions.push("u.`group` IN ('admin','superadmin','management')");
  else if (filter === 'active')  conditions.push("u.last_seen >= DATE_SUB(NOW(), INTERVAL 24 HOUR)");
  else if (filter === 'recent')  conditions.push("u.last_seen >= DATE_SUB(NOW(), INTERVAL 7 DAY)");
  else if (filter === 'flagged') conditions.push(`EXISTS (SELECT 1 FROM flagged_users f WHERE f.license = CONCAT('license:', SUBSTRING(u.identifier, LOCATE(':', u.identifier)+1)) AND f.flagged > 0)`);

  const where = conditions.join(' AND ');
  const orderBy = sort === 'recent' ? 'u.last_seen IS NULL, u.last_seen DESC' : 'u.firstname ASC';

  try {
    const [rows] = await db.query(
      `SELECT
        u.identifier, u.firstname, u.lastname,
        CONCAT(u.firstname, ' ', u.lastname) as name,
        u.job, u.job_grade, u.\`group\` as group_name,
        u.accounts, u.skin, u.last_property, u.dateofbirth,
        u.last_seen, m.photoId,
        (SELECT COUNT(*) FROM flagged_users f
         WHERE f.license = CONCAT('license:', SUBSTRING(u.identifier, LOCATE(':', u.identifier)+1))
         AND f.flagged > 0) as flag_count
       FROM users u
       LEFT JOIN mdt_char_profiles m ON m.identifier = u.identifier
       WHERE ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM users u WHERE ${where}`,
      params
    );

    const players = rows.map(r => {
      let accounts = {};
      try {
        const raw = typeof r.accounts === 'string' ? JSON.parse(r.accounts) : r.accounts;
        if (Array.isArray(raw)) {
          raw.forEach(a => { if (a?.name) accounts[a.name] = a.money ?? 0; });
        } else {
          accounts = raw || {};
        }
      } catch {}
      return { ...r, accounts };
    });

    res.json({ players, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Players fetch error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:identifier/siblings - other characters on the same account
router.get('/:identifier/siblings', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  // Extract hash (everything after charN:)
  const hash = identifier.replace(/^char\d+:/, '');
  try {
    const [rows] = await db.query(
      `SELECT identifier, firstname, lastname, job, job_grade, \`group\` as group_name, last_seen
       FROM users
       WHERE identifier REGEXP CONCAT('^char[0-9]+:', ?) AND identifier != ?
       ORDER BY identifier ASC`,
      [hash, identifier]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:identifier/summary
router.get('/:identifier/summary', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  const hash = identifier.includes(':') ? identifier.split(':').slice(1).join(':') : identifier;
  const licenseKey = 'license:' + hash;
  const out = {};

  try { const [[f]] = await db.query(`SELECT COUNT(*) as total, SUM(flagged > 0) as active FROM flagged_users WHERE license = ? OR license = ?`, [licenseKey, identifier]); out.flags = { total: Number(f.total)||0, active: Number(f.active)||0 }; } catch { out.flags = { total: 0, active: 0 }; }
  try { const [[s]] = await db.query(`SELECT COUNT(*) as n FROM users WHERE identifier REGEXP CONCAT('^char[0-9]+:', ?) AND identifier != ?`, [hash, identifier]); out.siblingCount = Number(s.n)||0; } catch { out.siblingCount = 0; }
  try { const [[b]] = await db.query(`SELECT COUNT(*) as total, SUM(paid=0) as unpaid, SUM(CASE WHEN paid=0 THEN amount ELSE 0 END) as total_owed FROM billing WHERE identifier = ?`, [identifier]); out.billing = { total: Number(b.total)||0, unpaid: Number(b.unpaid)||0, total_owed: Number(b.total_owed)||0 }; } catch { out.billing = { total: 0, unpaid: 0, total_owed: 0 }; }
  try { const [[v]] = await db.query(`SELECT COUNT(*) as n FROM owned_vehicles WHERE owner = ?`, [identifier]); out.vehicleCount = Number(v.n)||0; } catch { out.vehicleCount = 0; }
  try { const [[hc]] = await db.query(`SELECT COUNT(*) as n FROM housing_v3 WHERE JSON_UNQUOTE(JSON_EXTRACT(ownerInfo, '$.identifier')) = ?`, [identifier]); out.propertyCount = Number(hc.n)||0; } catch { out.propertyCount = 0; }
  try { const [[invRow]] = await db.query('SELECT inventory FROM users WHERE identifier = ?', [identifier]); const invData = typeof invRow?.inventory === 'string' ? JSON.parse(invRow.inventory) : (invRow?.inventory || []); out.inventoryCount = Array.isArray(invData) ? invData.filter(i => i?.name && (i?.count ?? 0) > 0).length : 0; } catch { out.inventoryCount = 0; }
  try { const [[mdt]] = await db.query(`SELECT id FROM mdt_char_profiles WHERE identifier = ? LIMIT 1`, [identifier]); out.hasMdtProfile = !!mdt; } catch { out.hasMdtProfile = null; }
  try { const [[idc]] = await db.query(`SELECT COUNT(*) as n FROM users_identifiers WHERE license_hash = ?`, [hash]); out.hasIdentifiers = Number(idc.n) > 0; } catch { out.hasIdentifiers = null; }
  try { const [[ipc]] = await db.query(`SELECT COUNT(DISTINCT ip) as n FROM users_identifiers WHERE license_hash = ? AND ip IS NOT NULL AND ip != ''`, [hash]); out.ipCount = Number(ipc.n)||0; } catch { out.ipCount = 0; }
  // `fivem` is absent on a stock users_identifiers table. Naming it made the
  // whole query fail, so every platform identifier silently disappeared and the
  // profile showed only the licence.
  try {
    const platformCols = [];
    for (const col of ['steam', 'discord', 'fivem', 'live', 'xbl']) {
      if (await hasColumns('users_identifiers', [col])) platformCols.push(col);
    }
    const ids = new Set();
    ids.add('license:' + hash);
    if (platformCols.length) {
      const [idRows] = await db.query(
        `SELECT DISTINCT ${platformCols.map(c => `\`${c}\``).join(', ')}
         FROM users_identifiers WHERE license_hash = ?`, [hash]
      );
      for (const row of idRows) {
        for (const col of platformCols) {
          const val = row[col];
          if (val) ids.add(String(val).startsWith(`${col}:`) ? String(val) : `${col}:${val}`);
        }
      }
    }
    out.playerIdentifiers = [...ids];
  } catch { out.playerIdentifiers = ['license:' + hash]; }
  try { const [rc] = await db.query(`SELECT l.action, l.performed_by, l.created_at, l.details, CONCAT(u.firstname,' ',u.lastname) AS performer_name FROM staff_audit_logs l LEFT JOIN users u ON u.identifier=l.performed_by WHERE l.target=? AND (l.action LIKE 'Edited%' OR l.action LIKE 'Added%' OR l.action LIKE 'Removed%' OR l.action LIKE 'Toggled%' OR l.action LIKE 'Deleted%') ORDER BY l.created_at DESC LIMIT 8`, [identifier]); out.recentChanges = rc; } catch { out.recentChanges = []; }
  try { const [[mu]] = await db.query(`SELECT created_at FROM staff_audit_logs WHERE target=? AND action='Edited player money' ORDER BY created_at DESC LIMIT 1`, [identifier]); out.lastMoneyUpdate = mu?.created_at || null; } catch { out.lastMoneyUpdate = null; }
  try { const [[ju]] = await db.query(`SELECT created_at FROM staff_audit_logs WHERE target=? AND action='Edited player job' ORDER BY created_at DESC LIMIT 1`, [identifier]); out.lastJobUpdate = ju?.created_at || null; } catch { out.lastJobUpdate = null; }
  try { const [[ls]] = await db.query(`SELECT last_seen FROM users WHERE identifier = ?`, [identifier]); out.last_seen = ls?.last_seen || null; } catch { out.last_seen = null; }
  // users_identifiers stamps connections with `last_seen`; `recorded_at` does
  // not exist, so both of these used to fail and report null.
  const seenCol = (await pickColumn('users_identifiers', ['recorded_at', 'last_seen', 'created_at'])) || null;
  try {
    if (!seenCol) throw new Error('no timestamp column');
    const [[fs]] = await db.query(
      `SELECT MIN(\`${seenCol}\`) as first_seen FROM users_identifiers WHERE license_hash = ?`, [hash]);
    out.first_seen = fs?.first_seen || null;
  } catch { out.first_seen = null; }
  // Fall back to the character's own creation date when no connection history
  // exists, so "Account Created" is not blank for a character that has one.
  if (!out.first_seen) {
    try { const [[cr]] = await db.query(`SELECT created_at FROM users WHERE identifier = ?`, [identifier]); out.first_seen = cr?.created_at || null; } catch {}
  }
  try {
    const order = seenCol ? `ORDER BY \`${seenCol}\` DESC` : 'ORDER BY id DESC';
    const [[cip]] = await db.query(
      `SELECT ip FROM users_identifiers WHERE license_hash = ? AND ip IS NOT NULL AND ip != '' ${order} LIMIT 1`, [hash]);
    out.currentIp = cip?.ip || null;
  } catch { out.currentIp = null; }
  try { const [[msz]] = await db.query(`SELECT LENGTH(metadata) as sz FROM users WHERE identifier = ?`, [identifier]); out.metadataSize = Number(msz?.sz || 0); } catch { out.metadataSize = 0; }

  res.json(out);
});

// POST /api/players/:identifier/jobs — add secondary job
router.post('/:identifier/jobs', authMiddleware, requireAction('character.job'), async (req, res) => {
  const { identifier } = req.params;
  const { job, grade = 0 } = req.body;
  if (!job) return res.status(400).json({ error: 'job required' });
  try {
    await db.query(
      `INSERT INTO user_jobs (identifier, job, grade) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE grade = VALUES(grade)`,
      [identifier, job, grade]
    );
    const [rows] = await db.query(
      `SELECT uj.job, uj.grade,
              COALESCE(j.label, uj.job) AS job_label,
              COALESCE(jg.label, CAST(uj.grade AS CHAR)) AS grade_label
       FROM user_jobs uj
       LEFT JOIN jobs j ON j.name = uj.job
       LEFT JOIN job_grades jg ON jg.job_name = uj.job AND jg.grade = uj.grade
       WHERE uj.identifier = ? ORDER BY uj.job ASC`,
      [identifier]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/players/:identifier/jobs/:job — remove secondary job
router.delete('/:identifier/jobs/:job', authMiddleware, requireAction('character.job'), async (req, res) => {
  const { identifier, job } = req.params;
  try {
    req.auditBefore = { job };
    await db.query(`DELETE FROM user_jobs WHERE identifier = ? AND job = ?`, [identifier, job]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/players/:identifier/jobs — secondary jobs from user_jobs
router.get('/:identifier/jobs', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT uj.job, uj.grade,
              COALESCE(j.label, uj.job) AS job_label,
              COALESCE(jg.label, CAST(uj.grade AS CHAR)) AS grade_label
       FROM user_jobs uj
       LEFT JOIN jobs j ON j.name = uj.job
       LEFT JOIN job_grades jg ON jg.job_name = uj.job AND jg.grade = uj.grade
       WHERE uj.identifier = ?
       ORDER BY uj.job ASC`,
      [identifier]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:identifier/iphistory
router.get('/:identifier/iphistory', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  const hash = identifier.includes(':') ? identifier.split(':').slice(1).join(':') : identifier;
  try {
    const [rows] = await db.query(
      `SELECT ip, COUNT(*) as seen FROM users_identifiers WHERE license_hash = ? AND ip IS NOT NULL AND ip != '' GROUP BY ip ORDER BY seen DESC`,
      [hash]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/players/:identifier - full player profile
router.get('/:identifier', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    const [[user]] = await db.query(
      `SELECT * FROM users WHERE identifier = ?`, [identifier]
    );
    if (!user) return res.status(404).json({ error: 'Player not found' });

    // Parse JSON fields
    try {
      const raw = typeof user.accounts === 'string' ? JSON.parse(user.accounts) : user.accounts;
      // ESX stores accounts as either {money:0} or [{name:'money',money:0}] depending on version
      if (Array.isArray(raw)) {
        const obj = {};
        raw.forEach(a => { if (a?.name) obj[a.name] = a.money ?? 0; });
        user.accounts = obj;
      } else {
        user.accounts = raw || {};
      }
    } catch { user.accounts = {}; }
    try { user.inventory = typeof user.inventory === 'string' ? JSON.parse(user.inventory) : user.inventory || []; } catch {}
    try { user.loadout = typeof user.loadout === 'string' ? JSON.parse(user.loadout) : user.loadout || []; } catch {}
    try { user.metadata = typeof user.metadata === 'string' ? JSON.parse(user.metadata) : user.metadata || {}; } catch {}
    try { user.rep = typeof user.rep === 'string' ? JSON.parse(user.rep) : user.rep || null; } catch { user.rep = null; }
    user.group_name = user.group || 'user';

    try {
      const [[mdt]] = await db.query('SELECT photoId, contact FROM mdt_char_profiles WHERE identifier = ?', [identifier]);
      if (mdt?.photoId) user.photoId = mdt.photoId;
      if (mdt?.contact) {
        try {
          const contact = typeof mdt.contact === 'string' ? JSON.parse(mdt.contact) : mdt.contact;
          if (contact?.address) user.address = contact.address;
        } catch {}
      }
    } catch {}

    try {
      const hash = identifier.substring(6); // strip 'char1:' or 'char2:'
      const computedLicense = 'license:' + hash;
      console.log('[flags] identifier:', identifier, '→ license:', computedLicense);
      const [flags] = await db.query(
        `SELECT f.id, f.license, f.reason, f.flagged, f.admin_only, f.timestamp, f.added_by, f.notify,
                CONCAT(a.firstname, ' ', a.lastname) AS added_by_name
         FROM flagged_users f
         LEFT JOIN users a ON a.identifier = f.added_by
         WHERE f.license = ? OR f.license = ?
         ORDER BY f.timestamp DESC`,
        [computedLicense, identifier]
      );
      console.log('[flags] found:', flags.length, 'records');
      user.flaggedRecords = flags || [];
    } catch (e) { console.error('flaggedRecords error:', e.message); user.flaggedRecords = []; }

    res.json(user);
  } catch (err) {
    console.error('Player fetch error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/players/:identifier/accounts - edit money (admin only)
// Setting a balance mints money out of nothing. Write access to the character
// page is not enough — this needs the capability as well.
router.put('/:identifier/accounts', authMiddleware, requireAction('character.money'), async (req, res) => {
  const { identifier } = req.params;
  const { accounts } = req.body;
  if (!accounts) return res.status(400).json({ error: 'accounts object required' });

  try {
    const [[row]] = await db.query('SELECT accounts FROM users WHERE identifier = ?', [identifier]);
    if (row) {
      let before = {};
      try {
        const raw = typeof row.accounts === 'string' ? JSON.parse(row.accounts) : row.accounts;
        if (Array.isArray(raw)) raw.forEach(a => { if (a?.name) before[a.name] = a.money ?? 0; });
        else before = raw || {};
      } catch {}
      req.auditBefore = { accounts: before };
    }
    await db.query(`UPDATE users SET accounts = ? WHERE identifier = ?`, [JSON.stringify(accounts), identifier]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/players/:identifier/group
// `group` decides who is staff in-game, so this is a privilege-escalation
// route: anyone who can set it can promote themselves or an accomplice.
router.put('/:identifier/group', authMiddleware, requireAction('character.group'), async (req, res) => {
  const { identifier } = req.params;
  const { group } = req.body;
  if (!group) return res.status(400).json({ error: 'group required' });
  try {
    const [[row]] = await db.query('SELECT `group` FROM users WHERE identifier = ?', [identifier]);
    req.auditBefore = { group: row?.group || 'user' };
    await db.query('UPDATE users SET `group` = ? WHERE identifier = ?', [group, identifier]);
    res.json({ success: true, group });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/players/:identifier/job - edit job (admin only)
router.put('/:identifier/job', authMiddleware, requireAction('character.job'), async (req, res) => {
  const { identifier } = req.params;
  const { job, job_grade } = req.body;
  if (!job) return res.status(400).json({ error: 'job required' });

  try {
    const [[row]] = await db.query('SELECT job, job_grade FROM users WHERE identifier = ?', [identifier]);
    req.auditBefore = { job: row?.job, job_grade: row?.job_grade };
    await db.query(`UPDATE users SET job = ?, job_grade = ? WHERE identifier = ?`, [job, job_grade || 0, identifier]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:identifier/vehicles
router.get('/:identifier/vehicles', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  const hash = identifier.includes(':') ? identifier.split(':').slice(1).join(':') : identifier;
  try {
    // `obtained`, `registration`, `isBoosted` and `fav` exist on some forks but
    // not on a stock owned_vehicles table. Naming them unconditionally made the
    // whole query fail with ER_BAD_FIELD_ERROR, so the Vehicles tab errored on
    // every character. Select what the schema actually has.
    const OPTIONAL = ['obtained', 'registration', 'isBoosted', 'fav'];
    const present = [];
    for (const col of OPTIONAL) {
      if (await hasColumns('owned_vehicles', [col])) present.push(col);
    }
    const extra = present.length ? ', ' + present.map((c) => `\`${c}\``).join(', ') : '';

    const [vehicles] = await db.query(
      `SELECT owner, plate, model, vehicle, stored, in_garage, job, type,
              parking, impound, mileage, nickname, stolen, last_accessed${extra}
       FROM owned_vehicles
       WHERE owner LIKE ?
       ORDER BY plate ASC`,
      [`char%:${hash}`]
    );

    const parsed = vehicles.map(v => {
      // The display model lives in the flat column on some rows and inside the
      // `vehicle` JSON blob on others; fall back rather than showing nothing.
      let model = v.model || null;
      if (!model && v.vehicle) {
        try {
          const blob = typeof v.vehicle === 'string' ? JSON.parse(v.vehicle) : v.vehicle;
          model = blob?.model || null;
        } catch { /* leave null */ }
      }
      return {
        plate: v.plate, model, stored: v.stored, in_garage: v.in_garage,
        job: v.job, type: v.type, parking: v.parking, impound: v.impound,
        mileage: v.mileage, nickname: v.nickname || null, stolen: v.stolen,
        last_accessed: v.last_accessed, character: v.owner.split(':')[0],
        obtained: v.obtained ?? null, registration: v.registration ?? null,
        isBoosted: v.isBoosted ?? null, fav: v.fav ?? null,
      };
    });
    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:identifier/identifiers
router.get('/:identifier/identifiers', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  // users table uses char1:hash — extract just the hash to match users_identifiers.license_hash
  const hash = identifier.includes(':') ? identifier.split(':').slice(1).join(':') : identifier;
  try {
    const [rows] = await db.query(
      `SELECT cfx_name, discord, fivem, steam, ip, recorded_at
       FROM users_identifiers
       WHERE license_hash = ?
       ORDER BY recorded_at DESC`,
      [hash]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** Loose equality for form values: null, undefined and '' all mean "unset". */
function sameValue(a, b) {
  const norm = (v) => {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v).trim();
  };
  return norm(a) === norm(b);
}

// PUT /api/players/:identifier/character
//
// One endpoint writes three separately-grantable groups of fields, so the
// permission check is per-field rather than per-route: whichever groups the
// request actually changes are the ones it needs rights for. Submitting a form
// with a field untouched therefore never trips a permission the caller lacks.
router.put('/:identifier/character', authMiddleware, requirePageWrite('players'), async (req, res) => {
  const { identifier } = req.params;
  const { firstname, lastname, dateofbirth, sex, height, phone_number, last_property } = req.body;
  try {
    const [[row]] = await db.query('SELECT firstname, lastname, dateofbirth, sex, height, phone_number, last_property FROM users WHERE identifier = ?', [identifier]);
    if (!row) return res.status(404).json({ error: 'Character not found' });

    const needed = new Set();
    if (!sameValue(firstname, row.firstname) || !sameValue(lastname, row.lastname)) needed.add('character.rename');
    if (!sameValue(last_property, row.last_property)) needed.add('character.address');
    if (!sameValue(dateofbirth, row.dateofbirth) || !sameValue(sex, row.sex) ||
        !sameValue(height, row.height) || !sameValue(phone_number, row.phone_number)) needed.add('character.details');

    for (const action of needed) {
      if (!hasAction(req.user?.role, action)) {
        return res.status(403).json({ error: `Your role cannot change that field (${action})` });
      }
    }

    req.auditBefore = { firstname: row?.firstname, lastname: row?.lastname, dateofbirth: row?.dateofbirth, sex: row?.sex, height: row?.height, phone_number: row?.phone_number, last_property: row?.last_property };
    const newFirstname = firstname || row?.firstname;
    const newLastname = lastname || row?.lastname;
    await db.query(
      `UPDATE users SET firstname=?, lastname=?, dateofbirth=?, sex=?, height=?, phone_number=?, last_property=? WHERE identifier=?`,
      [newFirstname, newLastname, dateofbirth || null, sex || null, height || null, phone_number || null, last_property || null, identifier]
    );
    try {
      await db.query(
        'UPDATE mdt_char_profiles SET firstname=?, lastname=? WHERE identifier=?',
        [newFirstname, newLastname, identifier]
      );
    } catch {}
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/players/:identifier/vehicles/:plate/fav — toggle favourite
router.patch('/:identifier/vehicles/:plate/fav', authMiddleware, requireAction('character.vehicles'), async (req, res) => {
  const { plate } = req.params;
  try {
    const [[row]] = await db.query('SELECT fav FROM owned_vehicles WHERE plate = ?', [plate]);
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });
    const newFav = row.fav ? 0 : 1;
    await db.query('UPDATE owned_vehicles SET fav = ? WHERE plate = ?', [newFav, plate]);
    res.json({ fav: newFav });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/players/:identifier/vehicles/:plate
router.put('/:identifier/vehicles/:plate', authMiddleware, requireAction('character.vehicles'), async (req, res) => {
  const oldPlate = req.params.plate;
  const { newPlate, type, stored, impound, nickname, newOwner } = req.body;
  const finalPlate = (newPlate || '').trim().toUpperCase() || oldPlate;
  const transferTo = (newOwner || '').trim() || null;

  try {
    if (transferTo) {
      const [[ownerRow]] = await db.query(`SELECT identifier FROM users WHERE identifier = ? LIMIT 1`, [transferTo]);
      if (!ownerRow) return res.status(400).json({ error: `Player identifier "${transferTo}" not found` });
    }

    const [[row]] = await db.query(
      `SELECT plate, type, stored, impound, vehicle, owner FROM owned_vehicles WHERE plate = ?`, [oldPlate]
    );
    let vehicleJson = null;
    if (row) {
      req.auditBefore = { plate: row.plate, type: row.type, stored: row.stored, impound: row.impound, owner: row.owner };
      let props = {};
      try { props = typeof row.vehicle === 'string' ? JSON.parse(row.vehicle) : row.vehicle || {}; } catch {}
      if (finalPlate !== oldPlate) props.plate = finalPlate;
      vehicleJson = JSON.stringify(props);
    }

    const sets = ['type=?', 'stored=?', 'impound=?', 'plate=?', 'nickname=?'];
    const vals = [type || null, stored ? 1 : 0, impound ? 1 : 0, finalPlate, nickname || null];
    if (vehicleJson !== null) { sets.push('vehicle=?'); vals.push(vehicleJson); }
    if (transferTo) { sets.push('owner=?'); vals.push(transferTo); }
    vals.push(oldPlate);

    await db.query(`UPDATE owned_vehicles SET ${sets.join(', ')} WHERE plate=?`, vals);
    res.json({ success: true, plate: finalPlate, owner: transferTo || undefined });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/players/:identifier/inventory/slot/:slot - edit an existing item
router.put('/:identifier/inventory/slot/:slot', authMiddleware, requireAction('character.inventory'), async (req, res) => {
  const { identifier, slot } = req.params;
  const { name, count, metadata } = req.body;
  try {
    const [[row]] = await db.query('SELECT inventory FROM users WHERE identifier = ?', [identifier]);
    if (!row) return res.status(404).json({ error: 'Player not found' });
    let inv = [];
    try { inv = typeof row.inventory === 'string' ? JSON.parse(row.inventory) : (row.inventory || []); } catch {}
    const slotNum = parseInt(slot);
    const idx = inv.findIndex(i => i.slot === slotNum);
    if (idx === -1) return res.status(404).json({ error: 'Item not found in slot' });
    req.auditBefore = { ...inv[idx] };
    inv[idx] = { ...inv[idx], name: name || inv[idx].name, count: Math.max(1, parseInt(count) || inv[idx].count) };
    if (metadata !== undefined) {
      inv[idx].metadata = Object.keys(metadata).length ? metadata : undefined;
    }
    await db.query('UPDATE users SET inventory = ? WHERE identifier = ?', [JSON.stringify(inv), identifier]);
    res.json({ success: true, inventory: inv });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/players/:identifier/inventory/slot/:slot - remove item by slot
router.delete('/:identifier/inventory/slot/:slot', authMiddleware, requireAction('character.inventory'), async (req, res) => {
  const { identifier, slot } = req.params;
  try {
    const [[row]] = await db.query('SELECT inventory FROM users WHERE identifier = ?', [identifier]);
    if (!row) return res.status(404).json({ error: 'Player not found' });
    let inv = [];
    try { inv = typeof row.inventory === 'string' ? JSON.parse(row.inventory) : (row.inventory || []); } catch {}
    if (!Array.isArray(inv)) inv = [];
    const slotNum = parseInt(slot);
    const item = inv.find(i => i.slot === slotNum);
    req.auditBefore = item ? { name: item.name, count: item.count, slot: slotNum } : { slot: slotNum };
    inv = inv.filter(i => i.slot !== slotNum);
    await db.query('UPDATE users SET inventory = ? WHERE identifier = ?', [JSON.stringify(inv), identifier]);
    res.json({ success: true, inventory: inv });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/players/:identifier/inventory/item - add an item
router.post('/:identifier/inventory/item', authMiddleware, requireAction('character.inventory'), async (req, res) => {
  const { identifier } = req.params;
  const { name, count, slot, weight, metadata } = req.body;
  if (!name || !count) return res.status(400).json({ error: 'name and count are required' });
  try {
    const [[row]] = await db.query('SELECT inventory FROM users WHERE identifier = ?', [identifier]);
    if (!row) return res.status(404).json({ error: 'Player not found' });
    let inv = [];
    try { inv = typeof row.inventory === 'string' ? JSON.parse(row.inventory) : (row.inventory || []); } catch {}
    if (!Array.isArray(inv)) inv = [];
    const usedSlots = inv.map(i => i.slot).filter(s => s !== undefined);
    const targetSlot = (slot !== undefined && slot !== null && slot !== '') ? parseInt(slot) : (usedSlots.length ? Math.max(...usedSlots) + 1 : 1);
    inv = inv.filter(i => i.slot !== targetSlot);
    const newItem = { name: String(name), count: parseInt(count), slot: targetSlot };
    if (weight) newItem.weight = parseFloat(weight);
    if (metadata && typeof metadata === 'object' && Object.keys(metadata).length) newItem.metadata = metadata;
    inv.push(newItem);
    inv.sort((a, b) => (a.slot ?? 999) - (b.slot ?? 999));
    await db.query('UPDATE users SET inventory = ? WHERE identifier = ?', [JSON.stringify(inv), identifier]);
    res.json({ success: true, inventory: inv, item: newItem });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/players/:identifier/vehicles - add a vehicle
router.post('/:identifier/vehicles', authMiddleware, requireAction('character.vehicles'), async (req, res) => {
  const { identifier } = req.params;
  const { plate, model, type, stored } = req.body;
  if (!plate || !model) return res.status(400).json({ error: 'plate and model are required' });
  const finalPlate = plate.trim().toUpperCase();
  try {
    const [[existing]] = await db.query('SELECT plate FROM owned_vehicles WHERE plate = ?', [finalPlate]);
    if (existing) return res.status(400).json({ error: 'Plate already in use' });
    const vehicleJson = JSON.stringify({ model: model.toLowerCase().replace(/\s/g, '_'), plate: finalPlate });
    await db.query(
      'INSERT INTO owned_vehicles (owner, plate, vehicle, stored, type) VALUES (?, ?, ?, ?, ?)',
      [identifier, finalPlate, vehicleJson, stored ? 1 : 0, type || 'car']
    );
    res.json({ success: true, vehicle: { plate: finalPlate, model: model.toLowerCase().replace(/\s/g, '_'), type: type || 'car', stored: stored ? 1 : 0, pound: null } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/players/:identifier/vehicles/:plate - remove a vehicle
router.delete('/:identifier/vehicles/:plate', authMiddleware, requireAction('character.vehicles'), async (req, res) => {
  const { plate } = req.params;
  try {
    const [[row]] = await db.query('SELECT plate, vehicle FROM owned_vehicles WHERE plate = ?', [plate]);
    if (!row) return res.status(404).json({ error: 'Vehicle not found' });
    let model = '';
    try { model = JSON.parse(row.vehicle)?.model || ''; } catch {}
    req.auditBefore = { plate: row.plate, model };
    await db.query('DELETE FROM owned_vehicles WHERE plate = ?', [plate]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/players/:identifier/disable - toggle disabled
router.put('/:identifier/disable', authMiddleware, requireAction('character.disable'), async (req, res) => {
  const { identifier } = req.params;
  try {
    const [[row]] = await db.query('SELECT disabled FROM users WHERE identifier = ?', [identifier]);
    if (!row) return res.status(404).json({ error: 'Player not found' });
    const newVal = row.disabled ? 0 : 1;
    req.auditBefore = { disabled: row.disabled };
    await db.query('UPDATE users SET disabled = ? WHERE identifier = ?', [newVal, identifier]);
    res.json({ success: true, disabled: newVal });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/players/:identifier/address - update MDT address
router.put('/:identifier/address', authMiddleware, requireAction('character.address'), async (req, res) => {
  const { identifier } = req.params;
  const { address } = req.body;
  try {
    const [[mdt]] = await db.query('SELECT contact FROM mdt_char_profiles WHERE identifier = ?', [identifier]);
    let contact = {};
    if (mdt?.contact) {
      try { contact = typeof mdt.contact === 'string' ? JSON.parse(mdt.contact) : mdt.contact; } catch {}
    }
    contact.address = address || '';
    const contactJson = JSON.stringify(contact);
    if (mdt) {
      await db.query('UPDATE mdt_char_profiles SET contact = ? WHERE identifier = ?', [contactJson, identifier]);
    } else {
      await db.query('INSERT INTO mdt_char_profiles (identifier, contact) VALUES (?, ?)', [identifier, contactJson]);
    }
    res.json({ success: true, address: contact.address });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/players/:identifier - delete character
// Irreversible: destroys the character and everything hanging off it.
router.delete('/:identifier', authMiddleware, requireAction('character.delete'), async (req, res) => {
  const { identifier } = req.params;
  try {
    const [[row]] = await db.query('SELECT firstname, lastname FROM users WHERE identifier = ?', [identifier]);
    if (!row) return res.status(404).json({ error: 'Player not found' });
    req.auditBefore = { firstname: row.firstname, lastname: row.lastname, identifier };
    await db.query('DELETE FROM users WHERE identifier = ?', [identifier]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// GET /api/players/:identifier/houses
router.get('/:identifier/houses', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    const [allRows] = await db.query(
      `SELECT houseId, locked, houseInfo, salesInfo, ownerInfo, houseKeys, shell, lastEntry, lastupdate FROM housing_v3`
    );

    const houses = allRows
      .filter(r => {
        try { return JSON.parse(r.ownerInfo || '{}').identifier === identifier; } catch { return false; }
      })
      .map(r => {
        let hi = {}, si = {}, sh = {};
        try { hi = JSON.parse(r.houseInfo || '{}'); } catch {}
        try { si = JSON.parse(r.salesInfo || '{}'); } catch {}
        try { sh = JSON.parse(r.shell || '{}'); } catch {}
        return {
          houseId:     r.houseId,
          locked:      r.locked,
          lastEntry:   r.lastEntry,
          address:     [hi.streetNumber, hi.streetName, hi.suburb].filter(Boolean).join(' ') || null,
          for_sale:    (si.forSale === true || si.forSale === 'true') ? 1 : 0,
          sale_price:  parseInt(si.salePrice) || 0,
          shell_model: sh.model || null,
          houseKeys:   r.houseKeys,
        };
      });

    res.json(houses);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:identifier/phone - lb-phone contacts/messages summary
router.get('/:identifier/phone', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    let phone = { contacts: [], messages: [] };

    try {
      const [contacts] = await db.query(
        `SELECT * FROM phone_contacts WHERE identifier = ? LIMIT 100`,
        [identifier]
      );
      phone.contacts = contacts;
    } catch {}

    try {
      const [messages] = await db.query(
        `SELECT * FROM phone_messages WHERE sender_identifier = ? OR receiver_identifier = ? ORDER BY created_at DESC LIMIT 50`,
        [identifier, identifier]
      );
      phone.messages = messages;
    } catch {}

    res.json(phone);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:identifier/social - phone numbers + social media profiles
router.get('/:identifier/social', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    // owner_id in phone_phones matches the users table identifier directly (char1:xxx, char2:xxx etc)
    const [phoneRows] = await db.query(
      `SELECT phone_number FROM phone_phones WHERE owner_id = ?`,
      [identifier]
    );
    const numbers = phoneRows.map(r => String(r.phone_number));
    if (!numbers.length) return res.json({ phones: [], birdy: [], instapic: [] });

    const ph = numbers.map(() => '?').join(',');

    let birdy = [], instapic = [], darkchat = [];

    try {
      const [rows] = await db.query(
        `SELECT username, display_name, phone_number FROM phone_twitter_accounts WHERE phone_number IN (${ph})`,
        numbers
      );
      birdy = rows;
    } catch {}

    try {
      const [rows] = await db.query(
        `SELECT username, display_name, phone_number FROM phone_instagram_accounts WHERE phone_number IN (${ph})`,
        numbers
      );
      instapic = rows;
    } catch {}

    try {
      const [rows] = await db.query(
        `SELECT username, phone_number FROM phone_darkchat_accounts WHERE phone_number IN (${ph})`,
        numbers
      );
      darkchat = rows;
    } catch {}

    res.json({ phones: numbers, birdy, instapic, darkchat });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:identifier/billing - player bills
router.get('/:identifier/billing', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT id, amount, reason, paid, created_at FROM billing WHERE identifier = ? ORDER BY created_at DESC LIMIT 100`,
      [identifier]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/players/:identifier/transactions - vivum invoices
router.get('/:identifier/transactions', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT vi.id, vi.sender, vi.sender_label, vi.recipient_label,
              vi.summary AS description, -ABS(vi.amount) AS amount, vi.timestamp AS created_at, vi.status,
              'recipient' AS role
       FROM vivum_invoices vi
       WHERE vi.recipient = ?
       UNION ALL
       SELECT vi.id, vi.sender, vi.sender_label, vi.recipient_label,
              vi.summary AS description, ABS(vi.amount) AS amount, vi.timestamp AS created_at, vi.status,
              'sender' AS role
       FROM vivum_invoices vi
       WHERE vi.sender = ?
       ORDER BY created_at DESC
       LIMIT 200`,
      [identifier, identifier]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/players/:identifier/transactions - create invoice
router.post('/:identifier/transactions', authMiddleware, requireAction('character.transactions'), async (req, res) => {
  const { identifier } = req.params;
  const { sender_label, recipient_label, summary, amount, status = 'pending' } = req.body;
  try {
    await db.query(
      `INSERT INTO vivum_invoices (recipient, sender, sender_label, recipient_label, summary, amount, status, timestamp)
       VALUES (?, 'admin', ?, ?, ?, ?, ?, NOW())`,
      [identifier, sender_label || '', recipient_label || '', summary || '', Math.abs(parseInt(amount) || 0), status]
    );
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/players/:identifier/transactions/:id - update invoice
router.put('/:identifier/transactions/:id', authMiddleware, requireAction('character.transactions'), async (req, res) => {
  const { id } = req.params;
  const { sender_label, recipient_label, summary, amount, status } = req.body;
  try {
    await db.query(
      `UPDATE vivum_invoices SET sender_label=?, recipient_label=?, summary=?, amount=?, status=? WHERE id=?`,
      [sender_label || '', recipient_label || '', summary || '', Math.abs(parseInt(amount) || 0), status || 'pending', id]
    );
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/players/:identifier/transactions/:id - delete invoice
router.delete('/:identifier/transactions/:id', authMiddleware, requireAction('character.transactions'), async (req, res) => {
  const { id } = req.params;
  try {
    await db.query(`DELETE FROM vivum_invoices WHERE id=?`, [id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/players/:identifier/ipinfo - IP geolocation via ip-api.com
router.get('/:identifier/ipinfo', authMiddleware, async (req, res) => {
  const ip = req.query.ip;
  if (!ip) return res.json({});
  try {
    const resp = await fetch(`http://ip-api.com/json/${ip}?fields=status,message,isp,org,hosting,country,countryCode,query`);
    const data = await resp.json();
    res.json({
      isp: data.isp || data.org || null,
      hosting: !!data.hosting,
      country: data.status === 'success' ? (data.country || null) : null,
      countryCode: data.status === 'success' ? (data.countryCode || null) : null,
    });
  } catch { res.json({}); }
});

// GET /api/players/:identifier/auditlog - full audit log
router.get('/:identifier/auditlog', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT l.action, l.performed_by, l.created_at, l.details, CONCAT(u.firstname,' ',u.lastname) AS performer_name
       FROM staff_audit_logs l
       LEFT JOIN users u ON u.identifier=l.performed_by
       WHERE l.target=?
       ORDER BY l.created_at DESC
       LIMIT 200`,
      [identifier]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/players/:identifier/phones
router.get('/:identifier/phones', authMiddleware, async (req, res) => {
  const { identifier } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.phone_number, p.name, p.is_setup, p.assigned, p.last_seen,
              tw.username AS twitter_username, tw.display_name AS twitter_display, tw.verified AS twitter_verified,
              ig.username AS ig_username, ig.display_name AS ig_display, ig.verified AS ig_verified,
              dc.username AS dc_username
       FROM phone_phones p
       LEFT JOIN phone_twitter_accounts tw ON tw.phone_number = p.phone_number
       LEFT JOIN phone_instagram_accounts ig ON ig.phone_number = p.phone_number
       LEFT JOIN phone_darkchat_accounts dc ON dc.phone_number = p.phone_number
       WHERE p.owner_id = ? ORDER BY p.last_seen DESC`,
      [identifier]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/players/:identifier/phones/:phoneId
router.put('/:identifier/phones/:phoneId', authMiddleware, requireAction('phone.edit'), async (req, res) => {
  const { phone_number, name } = req.body;
  try {
    await db.query('UPDATE phone_phones SET phone_number = ?, name = ? WHERE id = ?',
      [phone_number, name, req.params.phoneId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/players/:identifier/phones/:phoneId
router.delete('/:identifier/phones/:phoneId', authMiddleware, requireAction('phone.delete'), async (req, res) => {
  try {
    await db.query('DELETE FROM phone_phones WHERE id = ?', [req.params.phoneId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
