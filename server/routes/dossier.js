const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, hasCapability } = require('../middleware');
const { hasColumns, pickColumn } = require('../lib/schema');

const router = express.Router();
const canAccess = requirePage('dossier');

/**
 * Player dossier — a single read-only investigation report.
 *
 * The Player Profile page is an editing surface: it shows one character so you
 * can change it. This is the opposite — a frozen, exportable snapshot built for
 * answering a moderation question, and it deliberately crosses boundaries the
 * profile page does not:
 *
 *   • every character on the licence, not just the one you opened
 *   • accounts that share an IP or Steam/Discord identity with this player,
 *     which is what ban-evasion cases actually turn on
 *   • moderation history pooled across all of those characters
 *
 * Nothing here writes. Every section is guarded by a schema check so an install
 * missing `housing_v3` or `vivum_invoices` still produces the rest of the report.
 *
 * IP addresses and raw platform identifiers are gated behind the `canViewIPs`
 * capability and redacted for roles without it.
 */

/** ESX identifiers look like `char1:<licence hash>` — pull the hash out. */
function licenceHash(identifier) {
  return identifier.includes(':') ? identifier.split(':').slice(1).join(':') : identifier;
}

/** Run a query, returning [] if the table is missing or the query fails. */
async function safeQuery(sql, params = []) {
  try {
    const [rows] = await db.query(sql, params);
    return rows;
  } catch {
    return [];
  }
}

/** Parse the ESX `accounts` column, which is JSON in either object or array form. */
function parseAccounts(raw) {
  try {
    const val = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(val)) {
      const out = {};
      val.forEach((a) => { if (a?.name) out[a.name] = a.money ?? 0; });
      return out;
    }
    return val || {};
  } catch {
    return {};
  }
}

/** Mask an IP to its network portion for roles that can't see full addresses. */
function maskIp(ip) {
  if (!ip) return null;
  const s = String(ip);
  if (s.includes('.')) {
    const parts = s.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.x.x` : 'hidden';
  }
  return 'hidden';
}

// GET /api/dossier/search?q= — find a character to open a dossier on
router.get('/search', authMiddleware, canAccess, async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ results: [] });

  const like = `%${q}%`;
  const rows = await safeQuery(`
    SELECT identifier, firstname, lastname, job, \`group\` AS group_name, last_seen
    FROM users
    WHERE CONCAT(COALESCE(firstname,''),' ',COALESCE(lastname,'')) LIKE ? OR identifier LIKE ?
    ORDER BY last_seen IS NULL, last_seen DESC
    LIMIT 25
  `, [like, like]);

  res.json({
    results: rows.map((r) => ({
      identifier: r.identifier,
      name: `${r.firstname || ''} ${r.lastname || ''}`.trim() || 'Unknown',
      job: r.job,
      group: r.group_name,
      lastSeen: r.last_seen,
    })),
  });
});

// GET /api/dossier/:identifier — the full report
router.get('/:identifier', authMiddleware, canAccess, async (req, res) => {
  const identifier = req.params.identifier;
  const hash = licenceHash(identifier);
  const licenceKey = `license:${hash}`;
  const showIps = hasCapability(req.user?.role, 'canViewIPs');

  try {
    const [[subject]] = await db.query(`
      SELECT u.identifier, u.firstname, u.lastname, u.job, u.job_grade,
             u.\`group\` AS group_name, u.accounts, u.dateofbirth, u.last_seen,
             u.last_property, u.inventory
      FROM users u WHERE u.identifier = ?
    `, [identifier]);

    if (!subject) return res.status(404).json({ error: 'Character not found' });

    // ── Every character on this licence ──────────────────────────────────
    const characters = await safeQuery(`
      SELECT identifier, firstname, lastname, job, job_grade,
             \`group\` AS group_name, accounts, last_seen
      FROM users
      WHERE identifier REGEXP CONCAT('^char[0-9]+:', ?)
      ORDER BY identifier
    `, [hash]);

    const allIdentifiers = characters.length
      ? characters.map((c) => c.identifier)
      : [identifier];
    const placeholders = allIdentifiers.map(() => '?').join(',');

    // ── Platform identities and connection history ───────────────────────
    // Not every install carries every platform column (`fivem` is often absent),
    // and selecting a missing one would take the whole identity section down.
    const PLATFORM_FIELDS = ['steam', 'discord', 'fivem'];
    const idCols = [];
    for (const f of PLATFORM_FIELDS) {
      if (await hasColumns('users_identifiers', [f])) idCols.push(f);
    }
    const hasIp = await hasColumns('users_identifiers', ['ip']);

    const identityRows = idCols.length || hasIp
      ? await safeQuery(
          `SELECT DISTINCT ${[...idCols, ...(hasIp ? ['ip'] : [])].map((c) => `\`${c}\``).join(', ')}
           FROM users_identifiers WHERE license_hash = ?`,
          [hash]
        )
      : [];

    const uniq = (field) => [...new Set(identityRows.map((r) => r[field]).filter(Boolean))];
    const ips = hasIp ? uniq('ip') : [];
    const platforms = {
      license: licenceKey,
      steam:   idCols.includes('steam')   ? uniq('steam')   : [],
      discord: idCols.includes('discord') ? uniq('discord') : [],
      fivem:   idCols.includes('fivem')   ? uniq('fivem')   : [],
    };

    // ── Linked accounts: other licences seen on the same IP or platform ID ─
    // This is the ban-evasion signal — a different licence hash that shares a
    // connection fingerprint with this one.
    let linkedAccounts = [];
    if (await hasColumns('users_identifiers', ['license_hash'])) {
      const matchTerms = [];
      const matchParams = [];

      if (hasIp && ips.length) {
        matchTerms.push(`ip IN (${ips.map(() => '?').join(',')})`);
        matchParams.push(...ips);
      }
      for (const field of idCols) {
        if (platforms[field].length) {
          matchTerms.push(`\`${field}\` IN (${platforms[field].map(() => '?').join(',')})`);
          matchParams.push(...platforms[field]);
        }
      }

      if (matchTerms.length) {
        const picks = [
          ...idCols.map((c) => `MAX(\`${c}\`) AS \`${c}\``),
          ...(hasIp ? ['MAX(ip) AS ip'] : []),
        ].join(', ');
        const linkRows = await safeQuery(`
          SELECT license_hash${picks ? ', ' + picks : ''}
          FROM users_identifiers
          WHERE (${matchTerms.join(' OR ')}) AND license_hash != ?
          GROUP BY license_hash
          LIMIT 50
        `, [...matchParams, hash]);

        for (const link of linkRows) {
          const chars = await safeQuery(`
            SELECT identifier, firstname, lastname, last_seen, \`group\` AS group_name
            FROM users WHERE identifier REGEXP CONCAT('^char[0-9]+:', ?)
            LIMIT 10
          `, [link.license_hash]);

          // Why this account surfaced — staff need the reason, not just the link.
          const reasons = [];
          if (link.ip && ips.includes(link.ip)) reasons.push('shared IP');
          if (link.steam && platforms.steam.includes(link.steam)) reasons.push('shared Steam');
          if (link.discord && platforms.discord.includes(link.discord)) reasons.push('shared Discord');

          linkedAccounts.push({
            licenseHash: link.license_hash,
            reasons,
            sharedIp: showIps ? link.ip : maskIp(link.ip),
            characters: chars.map((c) => ({
              identifier: c.identifier,
              name: `${c.firstname || ''} ${c.lastname || ''}`.trim() || 'Unknown',
              group: c.group_name,
              lastSeen: c.last_seen,
            })),
          });
        }
      }
    }

    // ── Moderation across every character on the licence ──────────────────
    const sanctions = await safeQuery(`
      SELECT s.id, s.identifier, s.type, s.reason, s.duration, s.issued_by,
             s.status, s.created_at, s.expires_at, s.revoked_by, s.revoked_at
      FROM sanctions s
      WHERE s.identifier IN (${placeholders})
      ORDER BY s.created_at DESC
      LIMIT 200
    `, allIdentifiers);

    const flags = await safeQuery(
      `SELECT * FROM flagged_users WHERE license = ? OR license = ?`,
      [licenceKey, identifier]
    );

    // Report tables name the player differently between forks.
    const rIdCol = await pickColumn('apollo_reports', ['reporter_identifier', 'player_identifier']);
    const rNameCol = await pickColumn('apollo_reports', ['reporter_name', 'player_name']);
    const rSubject = await pickColumn('apollo_reports', ['subject', 'message']);
    const reports = rIdCol ? await safeQuery(`
      SELECT id, \`${rIdCol}\` AS player_identifier,
             ${rNameCol ? `\`${rNameCol}\`` : 'NULL'} AS player_name,
             ${rSubject ? `\`${rSubject}\`` : 'NULL'} AS subject,
             status, created_at, closed_at, closed_by_name,
             TIMESTAMPDIFF(MINUTE, created_at, closed_at) AS close_minutes
      FROM apollo_reports
      WHERE \`${rIdCol}\` IN (${placeholders})
      ORDER BY created_at DESC
      LIMIT 100
    `, allIdentifiers) : [];

    const staffActions = await safeQuery(`
      SELECT id, performed_by, action, created_at
      FROM staff_audit_logs
      WHERE target IN (${placeholders})
      ORDER BY created_at DESC
      LIMIT 100
    `, allIdentifiers);

    // ── Assets ────────────────────────────────────────────────────────────
    // The model column is `model` on some installs and `vehicle` on others;
    // resolve it rather than losing the whole section to a bad column name.
    const modelCol = await pickColumn('owned_vehicles', ['model', 'vehicle']);
    const vehicles = await safeQuery(`
      SELECT owner, plate, stored${modelCol ? `, \`${modelCol}\` AS model` : ', NULL AS model'}
      FROM owned_vehicles WHERE owner IN (${placeholders})
      LIMIT 200
    `, allIdentifiers);

    // housing_v3 keeps most detail inside JSON blobs; the flat `name`/`price`
    // columns this originally assumed don't exist on every install. Prefer the
    // street address out of houseInfo, since a raw houseId reads as an
    // internal key rather than a place.
    const houseLabel = await pickColumn('housing_v3', ['name', 'houseId', 'house']);
    const properties = houseLabel ? await safeQuery(`
      SELECT COALESCE(
               NULLIF(TRIM(CONCAT(
                 COALESCE(JSON_UNQUOTE(JSON_EXTRACT(houseInfo, '$.houseNumber')), ''), ' ',
                 COALESCE(JSON_UNQUOTE(JSON_EXTRACT(houseInfo, '$.streetName')), '')
               )), ''),
               \`${houseLabel}\`
             ) AS name,
             COALESCE(
               JSON_UNQUOTE(JSON_EXTRACT(salesInfo, '$.price')),
               JSON_UNQUOTE(JSON_EXTRACT(houseInfo, '$.price'))
             ) AS price,
             JSON_UNQUOTE(JSON_EXTRACT(ownerInfo, '$.identifier')) AS owner
      FROM housing_v3
      WHERE JSON_UNQUOTE(JSON_EXTRACT(ownerInfo, '$.identifier')) IN (${placeholders})
      LIMIT 100
    `, allIdentifiers) : [];

    const bills = await safeQuery(`
      SELECT id, identifier, label, sender, amount, paid, date
      FROM billing WHERE identifier IN (${placeholders})
      ORDER BY date DESC LIMIT 100
    `, allIdentifiers);

    const jobs = await safeQuery(
      `SELECT * FROM user_jobs WHERE identifier IN (${placeholders}) LIMIT 50`,
      allIdentifiers
    );

    const phones = await safeQuery(
      `SELECT id, phone_number, name, owner_id
       FROM phone_phones WHERE owner_id IN (${placeholders}) LIMIT 20`,
      allIdentifiers
    );

    // ── Totals worth surfacing at the top of the report ───────────────────
    const accounts = parseAccounts(subject.accounts);
    const unpaid = bills.filter((b) => !b.paid);

    res.json({
      generatedAt: new Date().toISOString(),
      generatedBy: req.user?.username || null,
      redacted: !showIps,

      subject: {
        identifier: subject.identifier,
        name: `${subject.firstname || ''} ${subject.lastname || ''}`.trim() || 'Unknown',
        job: subject.job,
        jobGrade: subject.job_grade,
        group: subject.group_name,
        dateOfBirth: subject.dateofbirth,
        lastSeen: subject.last_seen,
        accounts,
      },

      summary: {
        characterCount: characters.length,
        linkedAccountCount: linkedAccounts.length,
        sanctionCount: sanctions.length,
        activeSanctions: sanctions.filter((s) => s.status === 'active').length,
        banCount: sanctions.filter((s) => s.type === 'ban').length,
        flagCount: flags.filter((f) => Number(f.flagged) > 0).length,
        reportCount: reports.length,
        vehicleCount: vehicles.length,
        propertyCount: properties.length,
        unpaidBills: unpaid.length,
        unpaidTotal: unpaid.reduce((s, b) => s + Number(b.amount || 0), 0),
        knownIpCount: ips.length,
      },

      characters: characters.map((c) => ({
        identifier: c.identifier,
        name: `${c.firstname || ''} ${c.lastname || ''}`.trim() || 'Unknown',
        job: c.job,
        jobGrade: c.job_grade,
        group: c.group_name,
        lastSeen: c.last_seen,
        accounts: parseAccounts(c.accounts),
        isSubject: c.identifier === identifier,
      })),

      platforms: {
        license: platforms.license,
        steam:   showIps ? platforms.steam   : platforms.steam.map(() => 'hidden'),
        discord: showIps ? platforms.discord : platforms.discord.map(() => 'hidden'),
        fivem:   showIps ? platforms.fivem   : platforms.fivem.map(() => 'hidden'),
        ips:     showIps ? ips : ips.map(maskIp),
      },

      linkedAccounts,
      sanctions,
      flags,
      reports,
      staffActions,
      vehicles,
      properties,
      bills,
      jobs,
      phones,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
