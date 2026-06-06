const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage } = require('../middleware');

const router = express.Router();
const reportsOnly = requirePage('reports');

// GET /api/reports/stats
router.get('/stats', authMiddleware, reportsOnly, async (req, res) => {
  try {
    const [[totals]] = await db.query(`
      SELECT
        COUNT(*)                                                            AS total,
        SUM(DATE(created_at) = CURDATE())                                  AS today,
        SUM(YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())) AS this_month,
        ROUND(AVG(CASE WHEN closed_by_name != '(Self-Closed)' AND closed_at IS NOT NULL
                       THEN TIMESTAMPDIFF(MINUTE, created_at, closed_at) END), 1) AS avg_close_minutes,
        MIN(CASE WHEN closed_at IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, created_at, closed_at) END) AS fastest_minutes,
        MAX(CASE WHEN closed_at IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, created_at, closed_at) END) AS slowest_minutes,
        SUM(closed_by_name = '(Self-Closed)')                              AS self_closed_count
      FROM apollo_reports
    `);

    const [[trend]] = await db.query(`
      SELECT
        SUM(CASE WHEN created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 ELSE 0 END)                                                 AS this_week,
        SUM(CASE WHEN created_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY) AND created_at < DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS last_week
      FROM apollo_reports
    `);

    const selfPct = totals.total > 0
      ? Math.round(100 * totals.self_closed_count / totals.total * 10) / 10
      : 0;

    const weekChange = trend.last_week > 0
      ? Math.round((trend.this_week - trend.last_week) / trend.last_week * 1000) / 10
      : null;

    res.json({
      total:           totals.total,
      today:           totals.today,
      thisWeek:        trend.this_week,
      thisMonth:       totals.this_month,
      avgCloseMinutes: totals.avg_close_minutes,
      fastestMinutes:  totals.fastest_minutes,
      slowestMinutes:  totals.slowest_minutes,
      selfClosedCount: totals.self_closed_count,
      selfClosedPct:   selfPct,
      weekTrend:       { thisWeek: trend.this_week, lastWeek: trend.last_week, change: weekChange },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/analytics/hourly
router.get('/analytics/hourly', authMiddleware, reportsOnly, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT HOUR(created_at) AS hour, COUNT(*) AS count
      FROM apollo_reports
      GROUP BY HOUR(created_at)
      ORDER BY hour
    `);
    const result = Array.from({ length: 24 }, (_, i) => {
      const row = rows.find(r => r.hour === i);
      return { hour: i, count: row ? Number(row.count) : 0 };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/analytics/daily?days=30
router.get('/analytics/daily', authMiddleware, reportsOnly, async (req, res) => {
  const days = Math.min(parseInt(req.query.days) || 30, 365);
  try {
    const [rows] = await db.query(`
      SELECT DATE(created_at) AS day, COUNT(*) AS count
      FROM apollo_reports
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
      GROUP BY DATE(created_at)
      ORDER BY day
    `, [days]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/analytics/staff
router.get('/analytics/staff', authMiddleware, reportsOnly, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        closed_by_name,
        closed_by,
        COUNT(*) AS total_closed,
        ROUND(AVG(TIMESTAMPDIFF(MINUTE, created_at, closed_at)), 1) AS avg_minutes,
        MIN(TIMESTAMPDIFF(MINUTE, created_at, closed_at))           AS fastest_minutes,
        SUM(DATE(closed_at) = CURDATE())                            AS closed_today
      FROM apollo_reports
      WHERE closed_by_name != '(Self-Closed)'
        AND closed_at IS NOT NULL
      GROUP BY closed_by, closed_by_name
      ORDER BY total_closed DESC
      LIMIT 20
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/analytics/players
router.get('/analytics/players', authMiddleware, reportsOnly, async (req, res) => {
  try {
    const [topRows] = await db.query(`
      SELECT player_name, player_identifier, COUNT(*) AS report_count
      FROM apollo_reports
      GROUP BY player_identifier, player_name
      ORDER BY report_count DESC
      LIMIT 10
    `);
    const [repeatRows] = await db.query(`
      SELECT player_name, player_identifier, COUNT(*) AS times_reported
      FROM apollo_reports
      GROUP BY player_identifier, player_name
      HAVING COUNT(*) > 1
      ORDER BY times_reported DESC
      LIMIT 10
    `);
    res.json({ top: topRows, repeat: repeatRows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/:id  — must be before GET /
router.get('/:id(\\d+)', authMiddleware, reportsOnly, async (req, res) => {
  try {
    const [[report]] = await db.query(
      `SELECT *, TIMESTAMPDIFF(MINUTE, created_at, closed_at) AS close_minutes
       FROM apollo_reports WHERE id = ?`,
      [req.params.id]
    );
    if (!report) return res.status(404).json({ error: 'Report not found' });
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports
router.get('/', authMiddleware, reportsOnly, async (req, res) => {
  const {
    search = '',
    status = '',
    playerIdentifier = '',
    playerName = '',
    closedBy = '',
    closedByName = '',
    dateFrom = '',
    dateTo = '',
    selfClosed = '',
    staffClosed = '',
    slowOnly = '',
    sortBy = 'created_at',
    sortOrder = 'desc',
    page = 1,
    limit = 25,
  } = req.query;

  const conditions = [];
  const params = [];

  if (search) {
    const like = `%${search}%`;
    const num = parseInt(search);
    conditions.push('(id = ? OR player_name LIKE ? OR player_identifier LIKE ? OR closed_by_name LIKE ? OR closed_by LIKE ?)');
    params.push(isNaN(num) ? -1 : num, like, like, like, like);
  }
  if (status)           { conditions.push('status = ?');               params.push(status); }
  if (playerIdentifier) { conditions.push('player_identifier LIKE ?'); params.push(`%${playerIdentifier}%`); }
  if (playerName)       { conditions.push('player_name LIKE ?');       params.push(`%${playerName}%`); }
  if (closedBy)         { conditions.push('closed_by LIKE ?');         params.push(`%${closedBy}%`); }
  if (closedByName)     { conditions.push('closed_by_name LIKE ?');    params.push(`%${closedByName}%`); }
  if (dateFrom)         { conditions.push('DATE(created_at) >= ?');    params.push(dateFrom); }
  if (dateTo)           { conditions.push('DATE(created_at) <= ?');    params.push(dateTo); }
  if (selfClosed  === 'true') conditions.push("closed_by_name = '(Self-Closed)'");
  if (staffClosed === 'true') conditions.push("closed_at IS NOT NULL AND closed_by_name IS NOT NULL AND closed_by_name != '' AND closed_by_name != '(Self-Closed)'");
  if (slowOnly    === 'true') conditions.push('closed_at IS NOT NULL AND TIMESTAMPDIFF(MINUTE, created_at, closed_at) > 10');

  const where = conditions.length ? conditions.join(' AND ') : '1=1';

  const SORT_MAP = {
    created_at:        'created_at',
    closed_at:         'closed_at',
    close_time:        'TIMESTAMPDIFF(MINUTE, created_at, closed_at)',
  };
  const sort  = SORT_MAP[sortBy] || 'created_at';
  const order = sortOrder === 'asc' ? 'ASC' : 'DESC';
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM apollo_reports WHERE ${where}`,
      params
    );
    const [rows] = await db.query(
      `SELECT *, TIMESTAMPDIFF(MINUTE, created_at, closed_at) AS close_minutes
       FROM apollo_reports WHERE ${where}
       ORDER BY ${sort} ${order}
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    res.json({ rows, total: Number(total), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
