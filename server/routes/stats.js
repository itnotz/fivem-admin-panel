const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../middleware');

const router = express.Router();

// GET /api/stats - dashboard summary stats
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [[{ total_players }]] = await db.query(`SELECT COUNT(*) as total_players FROM users`);
    const [[{ total_vehicles }]] = await db.query(`SELECT COUNT(*) as total_vehicles FROM owned_vehicles`);
    
    const [topJobs] = await db.query(
      `SELECT job, COUNT(*) as count FROM users GROUP BY job ORDER BY count DESC LIMIT 10`
    );

    const [recentPlayers] = await db.query(
      `SELECT identifier, CONCAT(firstname, ' ', lastname) as name, job, accounts FROM users ORDER BY RAND() LIMIT 5`
    );

    let total_houses = 0;
    const tablesToTry = ['player_houses', 'owned_properties', 'housing', 'esx_property_owned'];
    for (const table of tablesToTry) {
      try {
        const [[row]] = await db.query(`SELECT COUNT(*) as c FROM \`${table}\``);
        total_houses = row.c; break;
      } catch {}
    }

    res.json({ total_players, total_vehicles, total_houses, topJobs, recentPlayers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
