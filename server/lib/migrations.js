const db = require('../db');

/**
 * Panel-owned tables.
 *
 * Everything else this panel touches belongs to the game server — ESX writes
 * it, the panel reads it. These two are ours: nothing in-game produces them,
 * so the panel both creates and writes them. They are namespaced `staff_` to
 * sit alongside staff_audit_logs and stay obviously distinct from ESX tables.
 *
 * Created with IF NOT EXISTS at boot, matching how staff_audit_logs is handled
 * in routes/logs.js — no migration runner, and safe to run on every start.
 */

const STATEMENTS = [
  /**
   * A "sit" is a staff member sitting with a player to deal with something —
   * the unit of front-line moderation work. Deliberately not tied to
   * apollo_reports by a foreign key: plenty of sits start from a Discord ping
   * or a staff member spotting something, with no report behind them.
   */
  `CREATE TABLE IF NOT EXISTS staff_sits (
     id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
     staff_username    VARCHAR(64)  NOT NULL,
     player_identifier VARCHAR(128) DEFAULT NULL,
     player_name       VARCHAR(128) DEFAULT NULL,
     report_id         INT UNSIGNED DEFAULT NULL,
     reason            VARCHAR(255) DEFAULT NULL,
     outcome           VARCHAR(64)  DEFAULT NULL,
     notes             TEXT         DEFAULT NULL,
     started_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     ended_at          DATETIME     DEFAULT NULL,
     created_by        VARCHAR(64)  DEFAULT NULL,
     created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
     PRIMARY KEY (id),
     KEY idx_staff  (staff_username, started_at),
     KEY idx_player (player_identifier),
     KEY idx_started (started_at)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  /**
   * Monthly KPI results, entered by management at month end.
   *
   * One row per person per metric per month. The unique key means re-entering
   * a month corrects the existing figures rather than silently duplicating
   * them — an upload is expected to be repeated when numbers are amended.
   *
   * period_month is CHAR(7) 'YYYY-MM' rather than a DATE: these are periods,
   * not days, and storing a fake day-of-month invites off-by-one bugs at
   * month boundaries.
   */
  `CREATE TABLE IF NOT EXISTS staff_kpis (
     id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
     username     VARCHAR(64)   NOT NULL,
     period_month CHAR(7)       NOT NULL,
     metric       VARCHAR(128)  NOT NULL,
     target       DECIMAL(12,2) DEFAULT NULL,
     actual       DECIMAL(12,2) DEFAULT NULL,
     note         VARCHAR(512)  DEFAULT NULL,
     uploaded_by  VARCHAR(64)   NOT NULL,
     uploaded_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     PRIMARY KEY (id),
     UNIQUE KEY uniq_entry (username, period_month, metric),
     KEY idx_period (period_month),
     KEY idx_user   (username, period_month)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

/**
 * Run at boot. Failures are logged rather than fatal: a panel pointed at a
 * read-only replica should still serve every other page.
 *
 * Note this only ever CREATEs. The panel's MySQL user is granted
 * SELECT/INSERT/UPDATE/DELETE/CREATE/INDEX and deliberately not ALTER or DROP
 * (see the least-privilege note in the README), so it can bring a table into
 * existence but can never change one that already exists. Anything that would
 * need an ALTER has to be applied out-of-band by a DBA — which is why, for
 * example, KPI metric direction lives in config/kpi-metrics.json rather than
 * as a column on staff_kpis.
 */
async function ensureTables() {
  for (const sql of STATEMENTS) {
    try {
      await db.query(sql);
    } catch (err) {
      const name = (sql.match(/EXISTS\s+(\w+)/) || [])[1] || 'table';
      console.error(`[migrations] could not create ${name}: ${err.message}`);
    }
  }
}

module.exports = { ensureTables };
