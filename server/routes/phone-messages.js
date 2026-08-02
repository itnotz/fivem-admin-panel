const express = require('express');
const db = require('../db');
const { authMiddleware, requirePage, requirePageWrite, requireAction } = require('../middleware');
const router = express.Router();
// Every route in this router requires read access to the `phones` page.
// Applied at the router level so a new endpoint cannot be added without a
// gate; individual routes layer their own write/role checks on top.
router.use(authMiddleware, requirePage('phones'));


// Discover schema: phone_phones owner column + message group/conversation table
let _schema = null;
async function getSchema() {
  if (_schema) return _schema;
  _schema = { ownerCol: 'owner_id', groupTable: null, groupIdCol: 'id', groupMembersCol: null, membersType: null };

  try {
    // 1. Find the phone_phones column that links to users.identifier
    const [oc] = await db.query(`
      SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'phone_phones'
      AND COLUMN_NAME IN ('owner_id','identifier','citizenid','owner')
      LIMIT 1
    `);
    if (oc.length) _schema.ownerCol = oc[0].COLUMN_NAME;

    // 2. Find any phone_message_* table (besides messages itself) that could store participants
    const [tables] = await db.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME LIKE 'phone_message%'
      AND TABLE_NAME NOT IN ('phone_message_messages')
    `);

    for (const { TABLE_NAME } of tables) {
      const [cols] = await db.query(`
        SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
        ORDER BY ORDINAL_POSITION
      `, [TABLE_NAME]);
      const colMap = Object.fromEntries(cols.map(c => [c.COLUMN_NAME, c.DATA_TYPE]));

      // Look for a column that stores participant phone numbers or identifiers
      const membersCol = Object.keys(colMap).find(c =>
        ['members','participants','member_list','phone_numbers','numbers','phones'].includes(c)
      );
      if (!membersCol) continue;

      // Sample a row to understand the format
      try {
        const [sample] = await db.query(`SELECT \`${membersCol}\` AS val FROM \`${TABLE_NAME}\` WHERE \`${membersCol}\` IS NOT NULL LIMIT 1`);
        if (sample.length) {
          const raw = sample[0].val;
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length) {
            const first = String(parsed[0]);
            // All-digit entries → phone numbers; anything else → likely identifiers
            _schema.membersType = /^\d+$/.test(first) ? 'phone_json' : 'identifier_json';
          }
        }
      } catch { _schema.membersType = 'unknown'; }

      const idCol = Object.keys(colMap).find(c => ['id','group_id','channel_id','conversation_id'].includes(c)) || 'id';
      _schema.groupTable    = TABLE_NAME;
      _schema.groupIdCol    = idCol;
      _schema.groupMembersCol = membersCol;
      break;
    }
  } catch (e) {
    console.error('[phone-messages schema]', e.message);
  }

  console.log('[phone-messages schema]', _schema);
  return _schema;
}

// Build the recipient sub-selects based on discovered schema
function buildRecipientSQL(schema) {
  const { ownerCol: oc, groupTable: gt, groupIdCol: gc, groupMembersCol: gm, membersType } = schema;

  if (gt && gm && membersType === 'phone_json') {
    // Members stored as JSON array of phone numbers e.g. ["11111","22222"]
    return `
      (SELECT pp2.phone_number
       FROM \`${gt}\` g
       JOIN phone_phones pp2 ON JSON_CONTAINS(g.\`${gm}\`, JSON_QUOTE(pp2.phone_number))
       WHERE g.\`${gc}\` = m.channel_id AND pp2.phone_number != m.sender
       LIMIT 1) AS recipient,
      NULLIF(CONCAT(
        (SELECT u2.firstname FROM \`${gt}\` g
         JOIN phone_phones pp2 ON JSON_CONTAINS(g.\`${gm}\`, JSON_QUOTE(pp2.phone_number))
         JOIN users u2 ON u2.identifier = pp2.\`${oc}\`
         WHERE g.\`${gc}\` = m.channel_id AND pp2.phone_number != m.sender
         LIMIT 1), ' ',
        (SELECT u2.lastname FROM \`${gt}\` g
         JOIN phone_phones pp2 ON JSON_CONTAINS(g.\`${gm}\`, JSON_QUOTE(pp2.phone_number))
         JOIN users u2 ON u2.identifier = pp2.\`${oc}\`
         WHERE g.\`${gc}\` = m.channel_id AND pp2.phone_number != m.sender
         LIMIT 1)
      ), ' ') AS recipient_name
    `;
  }

  if (gt && gm && membersType === 'identifier_json') {
    // Members stored as JSON array of user identifiers e.g. ["char1:abc","char2:def"]
    return `
      (SELECT pp2.phone_number
       FROM \`${gt}\` g
       JOIN users u2 ON JSON_CONTAINS(g.\`${gm}\`, JSON_QUOTE(u2.identifier))
       JOIN phone_phones pp2 ON pp2.\`${oc}\` = u2.identifier
       WHERE g.\`${gc}\` = m.channel_id AND pp2.phone_number != m.sender
       LIMIT 1) AS recipient,
      NULLIF(CONCAT(
        (SELECT u2.firstname FROM \`${gt}\` g
         JOIN users u2 ON JSON_CONTAINS(g.\`${gm}\`, JSON_QUOTE(u2.identifier))
         JOIN phone_phones pp2 ON pp2.\`${oc}\` = u2.identifier
         WHERE g.\`${gc}\` = m.channel_id AND pp2.phone_number != m.sender
         LIMIT 1), ' ',
        (SELECT u2.lastname FROM \`${gt}\` g
         JOIN users u2 ON JSON_CONTAINS(g.\`${gm}\`, JSON_QUOTE(u2.identifier))
         JOIN phone_phones pp2 ON pp2.\`${oc}\` = u2.identifier
         WHERE g.\`${gc}\` = m.channel_id AND pp2.phone_number != m.sender
         LIMIT 1)
      ), ' ') AS recipient_name
    `;
  }

  // Fallback: find who else has sent in the same channel (works for DMs without a group table)
  return `
    (SELECT m2.sender
     FROM phone_message_messages m2
     WHERE m2.channel_id = m.channel_id AND m2.sender != m.sender
     LIMIT 1) AS recipient,
    NULLIF(CONCAT(
      (SELECT u2.firstname
       FROM phone_message_messages m2
       JOIN phone_phones pp2 ON pp2.phone_number = m2.sender
       JOIN users u2 ON u2.identifier = pp2.\`${oc}\`
       WHERE m2.channel_id = m.channel_id AND m2.sender != m.sender
       LIMIT 1), ' ',
      (SELECT u2.lastname
       FROM phone_message_messages m2
       JOIN phone_phones pp2 ON pp2.phone_number = m2.sender
       JOIN users u2 ON u2.identifier = pp2.\`${oc}\`
       WHERE m2.channel_id = m.channel_id AND m2.sender != m.sender
       LIMIT 1)
    ), ' ') AS recipient_name
  `;
}

router.get('/', authMiddleware, async (req, res) => {
  const schema = await getSchema();
  const search = req.query.search?.trim() || '';
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;
  try {
    const conds = []; const params = [];
    if (search) { conds.push('(m.content LIKE ? OR m.sender LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM phone_message_messages m ${where}`, params
    );

    const recipientSQL = buildRecipientSQL(schema);
    const senderNameSQL = `
      COALESCE(
        (SELECT NULLIF(CONCAT(u.firstname, ' ', u.lastname), ' ')
         FROM phone_phones pp JOIN users u ON u.identifier = pp.\`${schema.ownerCol}\`
         WHERE pp.phone_number = m.sender LIMIT 1),
        (SELECT NULLIF(CONCAT(u.firstname, ' ', u.lastname), ' ')
         FROM users u WHERE u.phone_number = m.sender LIMIT 1)
      )
    `;
    const [rows] = await db.query(
      `SELECT m.id, m.channel_id, m.sender, m.content, m.timestamp,
              ${senderNameSQL} AS sender_name,
              ${recipientSQL}
       FROM phone_message_messages m
       ${where}
       ORDER BY m.timestamp DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, requireAction('phone.messageEdit'), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  const { content } = req.body;
  try {
    const [[row]] = await db.query('SELECT id FROM phone_message_messages WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Message not found' });
    req.auditBefore = { id };
    await db.query('UPDATE phone_message_messages SET content=? WHERE id=?', [content ?? null, id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authMiddleware, requireAction('phone.messageDelete'), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const [[row]] = await db.query('SELECT id FROM phone_message_messages WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Message not found' });
    req.auditBefore = { id };
    await db.query('DELETE FROM phone_message_messages WHERE id=?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
