const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `jobs` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('jobs'));


// GET /api/jobs - list all jobs
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [jobs] = await db.query(`SELECT name, label FROM jobs ORDER BY label ASC`);
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/jobs/:name/grades
router.get('/:name/grades', authMiddleware, async (req, res) => {
  try {
    const [grades] = await db.query(
      `SELECT * FROM job_grades WHERE job_name = ? ORDER BY grade ASC`,
      [req.params.name]
    );
    res.json(grades);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/jobs/:name/employees
router.get('/:name/employees', authMiddleware, async (req, res) => {
  try {
    const [employees] = await db.query(
      `SELECT u.identifier, CONCAT(u.firstname, ' ', u.lastname) as name, u.job_grade,
              jg.label as grade_label, jg.salary
       FROM users u
       LEFT JOIN job_grades jg ON jg.job_name = u.job AND jg.grade = u.job_grade
       WHERE u.job = ?
       ORDER BY u.job_grade DESC, u.firstname ASC`,
      [req.params.name]
    );
    res.json(employees);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/jobs/:name - edit job label
router.put('/:name', authMiddleware, requireAction('job.edit'), async (req, res) => {
  const { name } = req.params;
  const { label } = req.body;
  if (!label) return res.status(400).json({ error: 'label required' });
  try {
    const [[row]] = await db.query('SELECT label FROM jobs WHERE name = ?', [name]);
    req.auditBefore = { label: row?.label };
    await db.query('UPDATE jobs SET label = ? WHERE name = ?', [label, name]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/jobs/:name/grades/:grade - edit grade (all columns)
router.put('/:name/grades/:grade', authMiddleware, requireAction('job.gradeEdit'), async (req, res) => {
  const { name: jobName, grade } = req.params;
  try {
    const [[row]] = await db.query('SELECT * FROM job_grades WHERE job_name = ? AND grade = ?', [jobName, parseInt(grade)]);
    if (!row) return res.status(404).json({ error: 'Grade not found' });
    req.auditBefore = { name: row.name, label: row.label, salary: row.salary };

    const [columns] = await db.query('DESCRIBE job_grades');
    const protected_ = new Set(['id', 'job_name', 'grade']);
    const validCols = new Set(columns.map(c => c.Field).filter(f => !protected_.has(f)));

    const updates = {};
    for (const [k, v] of Object.entries(req.body)) {
      if (validCols.has(k)) updates[k] = v;
    }
    if (!Object.keys(updates).length) return res.json({ success: true });

    const setClauses = Object.keys(updates).map(k => `\`${k}\` = ?`).join(', ');
    await db.query(
      `UPDATE job_grades SET ${setClauses} WHERE job_name = ? AND grade = ?`,
      [...Object.values(updates), jobName, parseInt(grade)]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/jobs/:name/grades - add a new grade (handles extra columns like skin_male/skin_female)
router.post('/:name/grades', authMiddleware, requireAction('job.gradeCreate'), async (req, res) => {
  const { name: jobName } = req.params;
  const { grade, name, label, salary } = req.body;
  if (grade === undefined || grade === null || grade === '') return res.status(400).json({ error: 'Grade number is required' });
  try {
    const [columns] = await db.query('DESCRIBE job_grades');
    const colNames = new Set(columns.map(c => c.Field));

    const insertData = {
      job_name: jobName,
      grade: parseInt(grade),
      name: name || '',
      label: label || '',
      salary: salary || 0
    };

    // Include any extra valid columns from the request body
    const coreKeys = new Set(['id', 'job_name', 'grade', 'name', 'label', 'salary']);
    for (const [k, v] of Object.entries(req.body)) {
      if (!coreKeys.has(k) && colNames.has(k)) insertData[k] = v;
    }

    // Auto-default any required columns that have no default and weren't provided
    for (const col of columns) {
      if (col.Field === 'id' || col.Field in insertData) continue;
      if (col.Null === 'NO' && (col.Default === null || col.Default === undefined)) {
        insertData[col.Field] = /int|decimal|float|double/i.test(col.Type) ? 0 : '';
      }
    }

    const cols = Object.keys(insertData);
    const vals = Object.values(insertData);
    await db.query(
      `INSERT INTO job_grades (${cols.map(c => `\`${c}\``).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      vals
    );
    res.json({ success: true });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Grade number already exists' });
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/jobs/:name/grades/:grade - delete a grade
router.delete('/:name/grades/:grade', authMiddleware, requireAction('job.gradeDelete'), async (req, res) => {
  const { name: jobName, grade } = req.params;
  try {
    const [[row]] = await db.query('SELECT name, label FROM job_grades WHERE job_name = ? AND grade = ?', [jobName, parseInt(grade)]);
    if (!row) return res.status(404).json({ error: 'Grade not found' });
    req.auditBefore = { name: row.name, label: row.label };
    await db.query('DELETE FROM job_grades WHERE job_name = ? AND grade = ?', [jobName, parseInt(grade)]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/jobs - create a new job
router.post('/', authMiddleware, requireAction('job.create'), async (req, res) => {
  const { name, label } = req.body;
  if (!name || !label) return res.status(400).json({ error: 'name and label are required' });
  const cleanName = name.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  try {
    const [[existing]] = await db.query('SELECT name FROM jobs WHERE name = ?', [cleanName]);
    if (existing) return res.status(400).json({ error: 'Job name already exists' });
    await db.query('INSERT INTO jobs (name, label) VALUES (?, ?)', [cleanName, label]);
    res.json({ success: true, name: cleanName, label });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/jobs/:name - delete job and all its grades
router.delete('/:name', authMiddleware, requireAction('job.delete'), async (req, res) => {
  const { name } = req.params;
  try {
    const [[row]] = await db.query('SELECT label FROM jobs WHERE name = ?', [name]);
    if (!row) return res.status(404).json({ error: 'Job not found' });
    req.auditBefore = { label: row.label };
    await db.query('DELETE FROM job_grades WHERE job_name = ?', [name]);
    await db.query('DELETE FROM jobs WHERE name = ?', [name]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
