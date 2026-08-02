const fs = require('fs');
const path = require('path');

/**
 * KPI metric definitions.
 *
 * Direction — whether beating a target means a bigger or smaller number — is a
 * property of the metric, not of one month's figures. "Average response time"
 * is lower-is-better in every month, for every person. So it lives here rather
 * than in a column on staff_kpis.
 *
 * That is also the only option available: the panel's MySQL user is granted
 * SELECT/INSERT/UPDATE/DELETE/CREATE/INDEX and deliberately no ALTER, so a
 * column cannot be added to a table that already exists. Keeping this in config
 * means metric definitions can change without touching the database at all.
 *
 * Read from disk per call, like config/permissions.json, so edits apply without
 * a restart.
 */

const CONFIG_PATH = path.join(__dirname, '..', 'config', 'kpi-metrics.json');

const DEFAULT_DIRECTION = 'higher';

function loadMetrics() {
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    return raw.metrics || {};
  } catch {
    return {};
  }
}

/** Definition for a metric name, case-insensitively. Null if unknown. */
function definitionFor(metric) {
  const metrics = loadMetrics();
  const key = String(metric || '').trim().toLowerCase();
  if (metrics[key]) return metrics[key];
  // Fall back to a case-insensitive scan for keys stored with other casing.
  const found = Object.entries(metrics).find(([k]) => k.toLowerCase() === key);
  return found ? found[1] : null;
}

/** 'higher' | 'lower' — defaults to higher-is-better for unknown metrics. */
function directionFor(metric) {
  const def = definitionFor(metric);
  return def?.direction === 'lower' ? 'lower' : DEFAULT_DIRECTION;
}

/** Did this entry hit its target, accounting for direction? Null if unknown. */
function meetsTarget(actual, target, metric) {
  if (target == null || actual == null) return null;
  return directionFor(metric) === 'lower' ? actual <= target : actual >= target;
}

/**
 * Progress toward target where 100 always means "on target", whichever way the
 * metric runs. Null when the comparison would be meaningless (missing values,
 * or a divide by zero).
 */
function progressPercent(actual, target, metric) {
  if (target == null || actual == null) return null;
  const lower = directionFor(metric) === 'lower';
  const denominator = lower ? actual : target;
  if (!denominator) return null;
  const ratio = lower ? target / actual : actual / target;
  return isFinite(ratio) ? Math.round(ratio * 1000) / 10 : null;
}

/** The catalogue, for populating an entry form. */
function listMetrics() {
  return Object.entries(loadMetrics()).map(([name, def]) => ({
    name,
    direction: def.direction === 'lower' ? 'lower' : DEFAULT_DIRECTION,
    unit: def.unit || null,
    description: def.description || null,
  }));
}

module.exports = { directionFor, meetsTarget, progressPercent, listMetrics, definitionFor };
