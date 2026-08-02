const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');
const router = express.Router();

// These legacy endpoints expose server-wide counts, report widgets and a
// global entity search. They predate the permission model and were reachable
// by anyone with a login; gate them on `players`, which is the lowest page
// that already implies "may see character data".
// The role-aware staffing view lives in routes/staff-dashboard.js and scopes
// itself, so it is deliberately not gated here.
const dashOnly = requirePage('players');

// GET /api/dashboard/summary
router.get('/summary', authMiddleware, dashOnly, async (req, res) => {
  try {
    // Core counts — run in parallel
    const [
      [[{ players }]],
      [[{ vehicles }]],
      [[{ activeFlags }]],
      [[{ recentPlayers }]],
    ] = await Promise.all([
      db.query('SELECT COUNT(*) AS players FROM users'),
      db.query('SELECT COUNT(*) AS vehicles FROM owned_vehicles'),
      db.query('SELECT COUNT(*) AS activeFlags FROM flagged_users WHERE flagged IN (1, 2)'),
      db.query("SELECT COUNT(*) AS recentPlayers FROM users WHERE last_seen >= NOW() - INTERVAL 24 HOUR"),
    ]);

    // Optional tables — skip gracefully if missing
    let houses = 0, phones = 0;
    await Promise.allSettled([
      db.query('SELECT COUNT(*) AS c FROM housing_v3').then(([[r]]) => { houses = r.c; }),
      db.query('SELECT COUNT(*) AS c FROM phone_phones').then(([[r]]) => { phones = r.c; }),
    ]);

    // Health checks — all optional, skip on error
    const [dupPlatesR, orphanVehR, missingNamesR, orphanPhonesR] = await Promise.allSettled([
      db.query('SELECT COUNT(*) AS cnt FROM (SELECT plate FROM owned_vehicles GROUP BY plate HAVING COUNT(*) > 1) t'),
      db.query('SELECT COUNT(*) AS cnt FROM owned_vehicles ov WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.identifier = ov.owner)'),
      db.query("SELECT COUNT(*) AS cnt FROM users WHERE firstname IS NULL OR firstname = '' OR lastname IS NULL OR lastname = ''"),
      db.query('SELECT COUNT(*) AS cnt FROM phone_phones pp WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.identifier = pp.owner_id)'),
    ]);

    function cnt(res) { return res.status === 'fulfilled' ? (res.value[0][0].cnt || 0) : null; }
    function healthStatus(c, warnAt = 1, issueAt = 10) {
      if (c === null) return 'unknown';
      if (c >= issueAt) return 'issue';
      if (c >= warnAt) return 'warn';
      return 'ok';
    }

    const dupPlates   = cnt(dupPlatesR);
    const orphanVeh   = cnt(orphanVehR);
    const missingNames = cnt(missingNamesR);
    const orphanPhones = cnt(orphanPhonesR);

    const health = [
      { key: 'duplicate_plates',   label: 'Duplicate Plates',        count: dupPlates,    status: healthStatus(dupPlates, 1, 5),   route: '/vehicles' },
      { key: 'orphaned_vehicles',  label: 'Orphaned Vehicles',        count: orphanVeh,    status: healthStatus(orphanVeh, 1, 20),  route: '/vehicles' },
      { key: 'missing_names',      label: 'Missing Character Names',  count: missingNames, status: healthStatus(missingNames, 1, 10), route: '/players' },
    ];

    if (orphanPhones !== null) {
      health.push({ key: 'orphaned_phones', label: 'Orphaned Phone Records', count: orphanPhones, status: healthStatus(orphanPhones, 1, 20), route: '/phones' });
    }

    // Needs Attention — top active flags
    const [flagRows] = await db.query(
      `SELECT f.id, f.license, f.reason, f.flagged,
              CONCAT(u.firstname, ' ', u.lastname) AS player_name, u.identifier
       FROM flagged_users f
       LEFT JOIN users u ON u.identifier = CONCAT('char1:', SUBSTRING(f.license, 9))
       WHERE f.flagged IN (1, 2)
       ORDER BY f.timestamp DESC LIMIT 5`
    );

    const attention = flagRows.map(f => ({
      severity: f.flagged === 2 ? 'high' : 'medium',
      reason: f.reason || 'Flagged',
      player_name: f.player_name?.trim() || f.license || 'Unknown',
      identifier: f.identifier || null,
      type: 'flag',
    }));

    if (orphanVeh > 0) {
      attention.unshift({
        severity: orphanVeh >= 20 ? 'high' : 'low',
        reason: `${orphanVeh} vehicle(s) with no matching character in the database`,
        player_name: null,
        identifier: null,
        type: 'orphaned_vehicles',
      });
    }

    if (dupPlates > 0) {
      attention.push({
        severity: dupPlates >= 5 ? 'high' : 'medium',
        reason: `${dupPlates} duplicate vehicle plate(s) detected`,
        player_name: null,
        identifier: null,
        type: 'duplicate_plates',
      });
    }

    // Top 5 richest characters
    let topRich = [];
    try {
      const [richRows] = await db.query(
        `SELECT CONCAT(firstname, ' ', lastname) AS name, identifier,
                GREATEST(0, CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(accounts, '$.bank')), '0') AS SIGNED)) AS bank,
                GREATEST(0, CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(accounts, '$.money')), '0') AS SIGNED)) AS cash
         FROM users WHERE accounts IS NOT NULL
           AND CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(accounts, '$.bank')), '0') AS SIGNED) < 1000000000000
         ORDER BY bank DESC LIMIT 5`
      );
      topRich = richRows.map(r => ({
        name: r.name, identifier: r.identifier,
        bank: parseInt(r.bank) || 0, cash: parseInt(r.cash) || 0,
      }));
    } catch {}

    // Audit + glance stats
    let editsToday = 0, editsWeek = 0, newCharsToday = null, vehicleEditsToday = 0, propertyEditsToday = 0;
    await Promise.allSettled([
      db.query("SELECT COUNT(*) AS c FROM staff_audit_logs WHERE created_at >= CURDATE()").then(([[r]]) => { editsToday = r.c; }),
      db.query("SELECT COUNT(*) AS c FROM staff_audit_logs WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)").then(([[r]]) => { editsWeek = r.c; }),
      db.query("SELECT COUNT(*) AS c FROM users WHERE DATE(created_at) = CURDATE()").then(([[r]]) => { newCharsToday = r.c; }),
      db.query("SELECT COUNT(*) AS c FROM staff_audit_logs WHERE created_at >= CURDATE() AND action REGEXP 'ehicle'").then(([[r]]) => { vehicleEditsToday = r.c; }),
      db.query("SELECT COUNT(*) AS c FROM staff_audit_logs WHERE created_at >= CURDATE() AND action LIKE '%address%'").then(([[r]]) => { propertyEditsToday = r.c; }),
    ]);

    const issuesCount = health.filter(h => h.status === 'warn' || h.status === 'issue').length;

    // Watchlist extra checks
    let highBalanceCount = 0, invalidHousingCount = 0;
    await Promise.allSettled([
      db.query("SELECT COUNT(*) AS c FROM users WHERE accounts IS NOT NULL AND CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(accounts, '$.bank')), '0') AS SIGNED) BETWEEN 300000000 AND 999999999999").then(([[r]]) => { highBalanceCount = r.c; }),
      db.query("SELECT COUNT(*) AS c FROM housing_v3 WHERE ownerInfo IS NULL OR ownerInfo = '' OR ownerInfo = 'null'").then(([[r]]) => { invalidHousingCount = r.c; }),
    ]);

    const watchlist = [];
    if (highBalanceCount > 0)   watchlist.push({ key: 'high_balance',    title: 'High Bank Balance',       desc: `${highBalanceCount} character(s) with balance over $300M`,        severity: highBalanceCount > 5  ? 'high'   : 'medium', count: highBalanceCount,   route: '/players'  });
    if (orphanVeh > 0)          watchlist.push({ key: 'orphan_vehicles', title: 'Orphaned Vehicles',        desc: `${orphanVeh} vehicle(s) with no owner record`,                  severity: orphanVeh >= 20       ? 'high'   : 'low',    count: orphanVeh,          route: '/vehicles' });
    if (dupPlates > 0)          watchlist.push({ key: 'dup_plates',      title: 'Duplicate Plates',         desc: `${dupPlates} plate(s) appearing on multiple vehicles`,           severity: dupPlates >= 5        ? 'high'   : 'medium', count: dupPlates,          route: '/vehicles' });
    if (missingNames > 0)       watchlist.push({ key: 'missing_names',   title: 'Missing Character Names',  desc: `${missingNames} character(s) with no name set`,                 severity: missingNames >= 10    ? 'medium' : 'low',    count: missingNames,       route: '/players'  });
    if (orphanPhones !== null && orphanPhones > 0) watchlist.push({ key: 'orphan_phones',   title: 'Orphaned Phone Records',   desc: `${orphanPhones} phone(s) not linked to any character`,    severity: 'low',                                       count: orphanPhones,       route: '/phones'   });
    if (invalidHousingCount > 0) watchlist.push({ key: 'invalid_housing', title: 'Invalid Housing Owners',  desc: `${invalidHousingCount} propert(ies) with missing owner data`,   severity: 'medium',                                    count: invalidHousingCount, route: '/housing'  });

    // Recently viewed character profiles
    let recentViews = [];
    try {
      const [viewRows] = await db.query(
        `SELECT sal.performed_by, sal.target AS identifier, sal.created_at,
                CONCAT(u.firstname, ' ', u.lastname) AS player_name
         FROM staff_audit_logs sal
         LEFT JOIN users u ON u.identifier = sal.target
         WHERE sal.action = 'Viewed player profile'
         ORDER BY sal.created_at DESC LIMIT 5`
      );
      recentViews = viewRows.map(r => ({
        type: 'character',
        title: r.player_name?.trim() || r.identifier || 'Unknown',
        identifier: r.identifier,
        by: r.performed_by,
        at: r.created_at,
      }));
    } catch {}

    res.json({
      counts: { players, vehicles, houses, phones, activeFlags, recentPlayers },
      health,
      attention,
      topRich,
      audit:  { editsToday, editsWeek },
      glance: { newChars: newCharsToday, vehicleEdits: vehicleEditsToday, propertyEdits: propertyEditsToday, staffEdits: editsToday, sqlQueries: null, issues: issuesCount },
      watchlist,
      recentViews,
    });
  } catch (err) {
    console.error('[dashboard] summary error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/dashboard/report-widgets
router.get('/report-widgets', authMiddleware, dashOnly, async (req, res) => {
  try {
    const [[counts]] = await db.query(`
      SELECT
        COUNT(*) AS total,
        SUM(DATE(created_at) = CURDATE()) AS today,
        SUM(YEARWEEK(created_at, 1) = YEARWEEK(CURDATE(), 1)) AS this_week,
        SUM(CASE WHEN created_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY) AND created_at < DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS last_week,
        ROUND(AVG(CASE WHEN closed_by_name != '(Self-Closed)' AND closed_at IS NOT NULL
                       THEN TIMESTAMPDIFF(MINUTE, created_at, closed_at) END), 1) AS avg_close_minutes,
        SUM(closed_by_name = '(Self-Closed)') AS self_closed_count,
        SUM(closed_at IS NULL) AS open_count
      FROM apollo_reports
    `).catch(() => [[{ total: 0, today: 0, this_week: 0, last_week: 0, avg_close_minutes: null, self_closed_count: 0, open_count: 0 }]]);

    const [topCloser] = await db.query(`
      SELECT closed_by_name, COUNT(*) AS cnt
      FROM apollo_reports
      WHERE closed_by_name != '(Self-Closed)' AND DATE(closed_at) = CURDATE()
      GROUP BY closed_by_name ORDER BY cnt DESC LIMIT 1
    `).catch(() => [[]]);

    const [recent] = await db.query(`
      SELECT id, player_name, closed_by_name,
             TIMESTAMPDIFF(MINUTE, created_at, closed_at) AS close_minutes,
             created_at
      FROM apollo_reports
      ORDER BY created_at DESC LIMIT 5
    `).catch(() => [[]]);

    // 30-day daily trend
    const [trendRows] = await db.query(`
      SELECT DATE(created_at) AS day, COUNT(*) AS cnt
      FROM apollo_reports
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 29 DAY)
      GROUP BY DATE(created_at)
      ORDER BY day ASC
    `).catch(() => [[]]);

    // Build zero-filled array for all 30 days
    const trendMap = {};
    for (const row of trendRows) trendMap[row.day.toISOString().slice(0, 10)] = Number(row.cnt);
    const dailyTrend30 = [];
    const trendDates   = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dailyTrend30.push(trendMap[key] || 0);
      trendDates.push(d);
    }
    // 5 evenly-spaced x-axis labels (indices 0, 7, 14, 21, 29)
    const fmt = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const trendLabels30 = [0, 7, 14, 21, 29].map(i => fmt(trendDates[i]));

    // Last 7 days for bar chart
    const dailyVolume  = dailyTrend30.slice(-7);
    const dailyLabels7 = trendDates.slice(-7).map(d => fmt(d));

    const weekChange = counts.last_week > 0
      ? Math.round((counts.this_week - counts.last_week) / counts.last_week * 100)
      : null;

    res.json({
      today:           Number(counts.today) || 0,
      thisWeek:        Number(counts.this_week) || 0,
      weekChange,
      avgCloseMinutes: counts.avg_close_minutes,
      selfClosedPct:   counts.total > 0 ? Math.round(100 * counts.self_closed_count / counts.total) : 0,
      openReports:     Number(counts.open_count) || 0,
      topCloserToday:  topCloser[0] || null,
      recent:          recent,
      dailyTrend30,
      trendLabels30,
      dailyVolume,
      dailyLabels7,
    });
  } catch (err) {
    res.json({ today: 0, thisWeek: 0, weekChange: null, avgCloseMinutes: null, selfClosedPct: 0, topCloserToday: null, recent: [] });
  }
});

// GET /api/dashboard/search?q=
router.get('/search', authMiddleware, dashOnly, async (req, res) => {
  const q = (req.query.q || '').trim();
  if (q.length < 2) return res.json({ players: [], vehicles: [], phones: [], houses: [] });

  const like = `%${q}%`;
  try {
    const [players, vehicles] = await Promise.all([
      db.query(
        `SELECT identifier, CONCAT(firstname, ' ', lastname) AS name, job, last_seen
         FROM users WHERE CONCAT(firstname, ' ', lastname) LIKE ? OR identifier LIKE ? LIMIT 6`,
        [like, like]
      ).then(([r]) => r),
      db.query(
        `SELECT ov.plate, ov.model, CONCAT(u.firstname, ' ', u.lastname) AS player_name, u.identifier
         FROM owned_vehicles ov
         LEFT JOIN users u ON u.identifier = ov.owner
         WHERE ov.plate LIKE ? OR ov.model LIKE ? LIMIT 5`,
        [like, like]
      ).then(([r]) => r),
    ]);

    let phones = [], houses = [];

    await Promise.allSettled([
      db.query(
        `SELECT pp.phone_number, CONCAT(u.firstname, ' ', u.lastname) AS player_name, u.identifier
         FROM phone_phones pp
         LEFT JOIN users u ON u.identifier = pp.owner_id
         WHERE pp.phone_number LIKE ? LIMIT 5`,
        [like]
      ).then(([r]) => { phones = r; }),
      db.query(
        `SELECT houseId, houseInfo, ownerInfo FROM housing_v3 WHERE houseId LIKE ? LIMIT 4`,
        [like]
      ).then(([rows]) => {
        houses = rows.map(h => {
          let ownerName = null, addr = null;
          try { const o = JSON.parse(h.ownerInfo || '{}'); ownerName = o.name; } catch {}
          try { const i = JSON.parse(h.houseInfo || '{}'); addr = [i.streetNumber, i.streetName].filter(Boolean).join(' '); } catch {}
          return { houseId: h.houseId, address: addr, owner_name: ownerName };
        });
      }),
    ]);

    res.json({ players, vehicles, phones, houses });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
