const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');

const router = express.Router();
// Every route in this router requires read access to the `billing` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('billing'));

// GET /stats — headline figures for the page's metric row. Declared before
// any parameterised route so 'stats' is never read as a path parameter.
// Bills and invoices are separate tables; either may be absent.
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    let bills = 0, unpaid = 0, owed = 0, invoices = 0, pending = 0, any = false;
    try {
      const [[b]] = await db.query(`SELECT COUNT(*) total, SUM(paid=0) unpaid, SUM(CASE WHEN paid=0 THEN amount ELSE 0 END) owed FROM billing`);
      bills = Number(b.total)||0; unpaid = Number(b.unpaid)||0; owed = Number(b.owed)||0; any = true;
    } catch {}
    try {
      const [[i]] = await db.query(`SELECT COUNT(*) total, SUM(status='pending') pending FROM vivum_invoices`);
      invoices = Number(i.total)||0; pending = Number(i.pending)||0; any = true;
    } catch {}
    if (!any) return res.json({ unavailable: true });
    res.json({ bills, unpaid, owed, invoices, pending });
  } catch (err) {
    // A schema this panel does not have is not an error worth failing on.
    if (['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR','ER_BAD_DB_ERROR'].includes(err.code)) return res.json({ unavailable: true });
    res.status(500).json({ error: err.message });
  }
});


const B_WHERE = `(b.label LIKE ? OR b.identifier LIKE ? OR b.sender LIKE ? OR CONCAT(u.firstname,' ',u.lastname) LIKE ?)`;
const I_WHERE = `(vi.summary LIKE ? OR vi.recipient LIKE ? OR vi.sender LIKE ? OR CONCAT(u.firstname,' ',u.lastname) LIKE ?)`;

const B_SELECT = `
  'billing' AS source, b.id, b.identifier AS recipient, b.sender,
  b.target_type, b.target, b.label, b.amount, b.date AS ts,
  b.paid, b.paid_at, NULL AS status, NULL AS payments_num,
  NULL AS payments_period, NULL AS current_payment,
  NULL AS last_completed_payment, NULL AS summary,
  NULL AS sender_partner, NULL AS sender_label, NULL AS recipient_label,
  CONCAT(u.firstname,' ',u.lastname) AS recipient_name`;

const I_SELECT = `
  'invoice' AS source, vi.id, vi.recipient, vi.sender,
  NULL AS target_type, NULL AS target, vi.summary AS label, vi.amount, vi.timestamp AS ts,
  NULL AS paid, NULL AS paid_at, vi.status, vi.payments_num,
  vi.payments_period, vi.current_payment, vi.last_completed_payment, vi.summary,
  vi.sender_partner, vi.sender_label, vi.recipient_label,
  CONCAT(u.firstname,' ',u.lastname) AS recipient_name`;

// GET /api/billing?search=&page=&limit=&filter=all|billing|invoice
router.get('/', authMiddleware, async (req, res) => {
  const { search = '', page = 1, limit = 50, filter = 'all' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const lk = `%${search}%`;
  const bp = [lk, lk, lk, lk];
  const ip = [lk, lk, lk, lk];

  try {
    let rows, total;

    if (filter === 'billing') {
      const [r] = await db.query(
        `SELECT ${B_SELECT} FROM billing b LEFT JOIN users u ON u.identifier=b.identifier WHERE ${B_WHERE} ORDER BY b.date DESC LIMIT ? OFFSET ?`,
        [...bp, parseInt(limit), offset]
      );
      const [[{ total: t }]] = await db.query(
        `SELECT COUNT(*) AS total FROM billing b LEFT JOIN users u ON u.identifier=b.identifier WHERE ${B_WHERE}`, bp
      );
      rows = r; total = t;

    } else if (filter === 'invoice') {
      const [r] = await db.query(
        `SELECT ${I_SELECT} FROM vivum_invoices vi LEFT JOIN users u ON u.identifier=vi.recipient WHERE ${I_WHERE} ORDER BY vi.timestamp DESC LIMIT ? OFFSET ?`,
        [...ip, parseInt(limit), offset]
      );
      const [[{ total: t }]] = await db.query(
        `SELECT COUNT(*) AS total FROM vivum_invoices vi LEFT JOIN users u ON u.identifier=vi.recipient WHERE ${I_WHERE}`, ip
      );
      rows = r; total = t;

    } else {
      const [r] = await db.query(
        `SELECT * FROM (
           SELECT ${B_SELECT} FROM billing b LEFT JOIN users u ON u.identifier=b.identifier WHERE ${B_WHERE}
           UNION ALL
           SELECT ${I_SELECT} FROM vivum_invoices vi LEFT JOIN users u ON u.identifier=vi.recipient WHERE ${I_WHERE}
         ) combined ORDER BY ts DESC LIMIT ? OFFSET ?`,
        [...bp, ...ip, parseInt(limit), offset]
      );
      const [[{ total: t }]] = await db.query(
        `SELECT COUNT(*) AS total FROM (
           SELECT b.id FROM billing b LEFT JOIN users u ON u.identifier=b.identifier WHERE ${B_WHERE}
           UNION ALL
           SELECT vi.id FROM vivum_invoices vi LEFT JOIN users u ON u.identifier=vi.recipient WHERE ${I_WHERE}
         ) combined`,
        [...bp, ...ip]
      );
      rows = r; total = t;
    }

    res.json({ records: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/billing/billing/:id
router.put('/billing/:id', authMiddleware, requireAction('billing.billEdit'), async (req, res) => {
  const { identifier, sender, label, amount, paid, paid_at, target_type, target, date } = req.body;
  try {
    await db.query(
      `UPDATE billing SET identifier=?, sender=?, label=?, amount=?, paid=?, paid_at=?, target_type=?, target=?, date=? WHERE id=?`,
      [identifier || null, sender || null, label, parseInt(amount) || 0, paid ? 1 : 0, paid_at || null, target_type || null, target || null, date || null, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/billing/invoice/:id
router.put('/invoice/:id', authMiddleware, requireAction('billing.invoiceEdit'), async (req, res) => {
  const { status, sender, sender_partner, recipient, amount, summary, payments_num, payments_period, current_payment, sender_label, recipient_label, timestamp } = req.body;
  try {
    await db.query(
      `UPDATE vivum_invoices SET status=?, sender=?, sender_partner=?, recipient=?, amount=?, summary=?, payments_num=?, payments_period=?, current_payment=?, sender_label=?, recipient_label=?, timestamp=? WHERE id=?`,
      [
        status || 'pending',
        sender || null,
        sender_partner || null,
        recipient || null,
        parseInt(amount) || 0,
        summary || null,
        parseInt(payments_num) || 1,
        parseInt(payments_period) || 1,
        parseInt(current_payment) || 0,
        sender_label || null,
        recipient_label || null,
        timestamp || null,
        req.params.id
      ]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/billing/billing/:id
router.delete('/billing/:id', authMiddleware, requireAction('billing.billDelete'), async (req, res) => {
  try {
    await db.query('DELETE FROM billing WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/billing/invoice/:id
router.delete('/invoice/:id', authMiddleware, requireAction('billing.invoiceDelete'), async (req, res) => {
  try {
    await db.query('DELETE FROM vivum_invoices WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
