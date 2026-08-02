#!/usr/bin/env node
/**
 * Fill one existing character with believable data so every tab of the player
 * profile has something to show.
 *
 *   node scripts/seed-character.js <identifier>
 *   node scripts/seed-character.js <identifier> --wipe
 *
 * Unlike scripts/seed-mock.js, which invents whole `char1:MOCK…` characters,
 * this targets a character that already exists and only adds the related rows
 * around them — vehicles, property, finances, phone, connections, reports.
 *
 * Everything written is keyed to the target identifier, so --wipe removes it
 * again exactly. Two exceptions, because the original values cannot be
 * recovered once overwritten:
 *   • users.accounts   — balances are replaced; --wipe leaves them as seeded
 *   • users.inventory  — replaced; --wipe empties it rather than restoring
 * The script prints the previous values before touching them so they can be
 * put back by hand if needed.
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../db');

const DEFAULT_ID = 'char1:58faa27616b16c7ce9aa993b5adfbbfd707efe86';
const HOUSE_PREFIX = 'DEV_house_';

const arg = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const WIPE = process.argv.includes('--wipe');
const ID = arg[0] || DEFAULT_ID;
const HASH = ID.includes(':') ? ID.split(':').slice(1).join(':') : ID;
const LICENSE = `license:${HASH}`;

/** MySQL DATETIME in UTC — the ISO 'Z' suffix is rejected by DATETIME columns. */
const dt = (d) => new Date(d).toISOString().slice(0, 19).replace('T', ' ');
const daysAgo = (n) => dt(Date.now() - n * 86400000);
const hoursAgo = (n) => dt(Date.now() - n * 3600000);

/** Run a statement, reporting rather than aborting if a table is absent. */
async function run(label, sql, params = []) {
  try {
    const [res] = await db.query(sql, params);
    const n = res.affectedRows ?? 0;
    console.log(`  ${label.padEnd(22)} ${n}`);
    return n;
  } catch (err) {
    console.log(`  ${label.padEnd(22)} skipped (${err.code || err.message})`);
    return 0;
  }
}

async function wipe() {
  console.log(`\nRemoving seeded rows for ${ID}\n`);
  await run('owned_vehicles', 'DELETE FROM owned_vehicles WHERE owner = ?', [ID]);
  await run('housing_v3', 'DELETE FROM housing_v3 WHERE houseId LIKE ?', [`${HOUSE_PREFIX}%`]);
  await run('billing', 'DELETE FROM billing WHERE identifier = ?', [ID]);
  await run('vivum_invoices', 'DELETE FROM vivum_invoices WHERE recipient = ?', [ID]);
  await run('users_identifiers', 'DELETE FROM users_identifiers WHERE license_hash = ?', [HASH]);
  await run('phone_twitter', 'DELETE FROM phone_twitter_accounts WHERE phone_number = ?', ['555-0182']);
  await run('phone_instagram', 'DELETE FROM phone_instagram_accounts WHERE phone_number = ?', ['555-0182']);
  await run('phone_darkchat', 'DELETE FROM phone_darkchat_accounts WHERE phone_number = ?', ['555-0182']);
  await run('phone_phones', 'DELETE FROM phone_phones WHERE owner_id = ?', [ID]);
  await run('apollo_reports', 'DELETE FROM apollo_reports WHERE reporter_identifier = ?', [ID]);
  await run('flagged_users', 'DELETE FROM flagged_users WHERE license = ?', [LICENSE]);
  await run('user_jobs', 'DELETE FROM user_jobs WHERE identifier = ?', [ID]);
  await run('mdt_char_profiles', 'DELETE FROM mdt_char_profiles WHERE identifier = ?', [ID]);
  await run('staff_audit_logs', 'DELETE FROM staff_audit_logs WHERE target = ?', [ID]);
  await run('staff_sits', 'DELETE FROM staff_sits WHERE player_identifier = ?', [ID]);
  await run('users.inventory', 'UPDATE users SET inventory = ? WHERE identifier = ?', ['[]', ID]);
  console.log('\nDone. Note: account balances were left as seeded — set them by hand if needed.\n');
}

/* ── Seed data ───────────────────────────────────────────────────────── */

const item = (name, count, slot, description, weight = 100) => ({
  name, count, slot, metadata: { description, weight },
});

const INVENTORY = [
  item('bandage', 6, 1, 'Standard field dressing.', 100),
  item('bread', 3, 2, 'Slightly stale.', 150),
  item('water', 4, 3, 'Bottled water.', 150),
  item('fixkit', 1, 4, 'Repairs light vehicle damage.', 2000),
  item('radio', 1, 5, 'Department issue, channel 3.', 500),
  item('handcuffs', 1, 6, 'Department issue.', 400),
  item('gold', 2, 7, 'Recovered during a raid, pending evidence lodgement.', 1000),
  item('diamond', 1, 8, 'Held in evidence.', 800),
];

const vehicleJson = (model, plate, extra = {}) => JSON.stringify({
  model, plate, engineHealth: 985, bodyHealth: 940, fuelLevel: 68,
  dirtLevel: 3.4, color1: 12, color2: 12, wheels: 4, ...extra,
});

const VEHICLES = [
  { plate: 'DEAN 001', model: 'police3',  type: 'car', parking: 'Mission Row PD', mileage: 18422.5, stored: 1, nickname: 'Patrol Unit 12' },
  { plate: 'HOLLIS 1', model: 'sultanrs', type: 'car', parking: 'Legion Square',  mileage: 9210.2,  stored: 1, nickname: 'Weekend car' },
  { plate: 'DH 4471',  model: 'bison',    type: 'car', parking: 'Paleto Bay',     mileage: 44018.9, stored: 0, nickname: null },
  { plate: 'DH BIKE',  model: 'bati',     type: 'car', parking: 'Mission Row PD', mileage: 2140.0,  stored: 1, nickname: 'Commuter' },
];

// `target` is varchar(40) and holds the society being paid, not the player —
// a full char identifier does not fit and is not what ESX puts there.
const BILLS = [
  { label: 'Vehicle registration renewal',  sender: 'DMV',             society: 'society_government', amount: 1850, paid: 1, day: 34 },
  { label: 'Property rates — Vinewood',     sender: 'City Hall',       society: 'society_government', amount: 4200, paid: 1, day: 28 },
  { label: 'Speeding fine (Route 68)',      sender: 'LSPD',            society: 'society_police',     amount: 950,  paid: 1, day: 21 },
  { label: 'Hospital treatment',            sender: 'Pillbox Medical', society: 'society_ambulance',  amount: 3400, paid: 0, day: 12 },
  { label: 'Mechanic — suspension rebuild', sender: 'Bennys',          society: 'society_mechanic',   amount: 7650, paid: 0, day: 6 },
  { label: 'Parking infringement',          sender: 'City Hall',       society: 'society_government', amount: 275,  paid: 0, day: 2 },
];

const INVOICES = [
  { summary: 'Private security contract — Vanilla Unicorn', sender: 'Bahama Mamas', amount: 12500, status: 'paid',    day: 30 },
  { summary: 'Vehicle detailing',                            sender: 'Bennys',       amount: 2200,  status: 'paid',    day: 17 },
  { summary: 'Firearms licence renewal',                     sender: 'Ammu-Nation',  amount: 3800,  status: 'pending', day: 9 },
  { summary: 'Apartment furnishing',                         sender: 'Interiors LS', amount: 18400, status: 'pending', day: 3 },
];

const CONNECTIONS = [
  { ip: '203.219.44.118', steam: 'steam:11000010a4f2b91', discord: '284915077463539712', day: 1 },
  { ip: '203.219.44.118', steam: 'steam:11000010a4f2b91', discord: '284915077463539712', day: 9 },
  { ip: '118.208.16.72',  steam: 'steam:11000010a4f2b91', discord: '284915077463539712', day: 26 },
];

const REPORTS = [
  { subject: 'Player ramming vehicles at Legion',   type: 'Report', status: 'closed', created: 26, closed: 25, closer: 'dvzo' },
  { subject: 'Stuck inside garage shell',           type: 'Stuck',  status: 'closed', created: 14, closed: 14, closer: 'dvzo' },
  { subject: 'Lost vehicle after server restart',   type: 'Report', status: 'closed', created: 5,  closed: 4,  closer: 'dvzo' },
];

const AUDIT = [
  { action: 'Viewed player profile',  day: 21 },
  { action: 'Edited player job',      day: 18 },
  { action: 'Added vehicle to player', day: 12 },
  { action: 'Edited player money',    day: 7 },
  { action: 'Viewed player profile',  day: 2 },
];

async function seed() {
  const [[user]] = await db.query('SELECT * FROM users WHERE identifier = ?', [ID]);
  if (!user) {
    console.error(`\nNo character with identifier ${ID}. Nothing seeded.\n`);
    process.exit(1);
  }

  console.log(`\nSeeding ${user.firstname} ${user.lastname}  (${ID})`);
  console.log(`Previous accounts : ${user.accounts}`);
  console.log(`Previous inventory: ${String(user.inventory || '[]').slice(0, 60)}\n`);

  // Clear anything from a previous run so re-running doesn't duplicate.
  await wipeQuiet();

  console.log('Inserting:');

  await run('users (identity)', `
    UPDATE users SET
      accounts = ?, inventory = ?, job = ?, job_grade = ?,
      ssn = COALESCE(NULLIF(ssn,''), ?),
      created_at = COALESCE(created_at, ?),
      dateofbirth = COALESCE(NULLIF(dateofbirth,''), ?),
      sex = COALESCE(NULLIF(sex,''), ?),
      height = COALESCE(height, ?),
      phone_number = COALESCE(NULLIF(phone_number,''), ?),
      last_property = ?, last_seen = ?
    WHERE identifier = ?`,
    [
      JSON.stringify({ money: 4820, bank: 156830, black_money: 1250 }),
      JSON.stringify(INVENTORY),
      'police', 3,
      '412-88-7190',        // Citizen ID reads from ssn on this schema
      daysAgo(287),         // account creation date
      '1991-04-17', 'm', 182, '555-0182',
      `${HOUSE_PREFIX}vinewood`, hoursAgo(3),
      ID,
    ]);

  // Populate the flat `model` column as well as the JSON blob. The existing
  // mock rows leave it NULL, which is why vehicles render without a model name.
  for (const v of VEHICLES) {
    await run(`vehicle ${v.plate}`, `
      INSERT INTO owned_vehicles
        (owner, plate, vehicle, model, type, stored, parking, mileage, glovebox, trunk, in_garage, impound, nickname, stolen)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', ?, 0, ?, 0)`,
      [ID, v.plate, vehicleJson(v.model, v.plate), v.model, v.type, v.stored, v.parking, v.mileage, v.stored, v.nickname]);
  }

  await run('property', `
    INSERT INTO housing_v3 (houseId, locked, houseInfo, salesInfo, ownerInfo, houseKeys, shell, lastEntry, lastupdate)
    VALUES (?, 1, ?, ?, ?, '[]', 'High_Apartment', ?, ?)`,
    [
      `${HOUSE_PREFIX}vinewood`,
      JSON.stringify({ streetName: 'Vinewood Blvd', houseNumber: 412, forSale: false, price: 875000 }),
      JSON.stringify({ price: 875000, forSale: false }),
      JSON.stringify({ identifier: ID, name: `${user.firstname} ${user.lastname}` }),
      hoursAgo(3),
      dt(Date.now()),
    ]);

  // target_type/target are NOT NULL with no default, so both must be supplied.
  for (const b of BILLS) {
    await run(`bill ${b.amount}`, `
      INSERT INTO billing (identifier, sender, target_type, target, label, amount, paid, paid_at, date)
      VALUES (?, ?, 'society', ?, ?, ?, ?, ?, ?)`,
      [ID, b.sender, b.society, b.label, b.amount, b.paid, b.paid ? daysAgo(b.day - 1) : null, daysAgo(b.day)]);
  }

  for (const inv of INVOICES) {
    await run(`invoice ${inv.amount}`, `
      INSERT INTO vivum_invoices
        (recipient, sender, summary, amount, status, timestamp, payments_num, payments_period, current_payment, sender_label, recipient_label)
      VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?)`,
      [ID, inv.sender, inv.summary, inv.amount, inv.status, daysAgo(inv.day),
       inv.status === 'paid' ? 1 : 0, inv.sender, `${user.firstname} ${user.lastname}`]);
  }

  for (const c of CONNECTIONS) {
    await run(`connection ${c.ip}`, `
      INSERT INTO users_identifiers (license_hash, ip, steam, discord, last_seen)
      VALUES (?, ?, ?, ?, ?)`,
      [HASH, c.ip, c.steam, c.discord, daysAgo(c.day)]);
  }

  await run('phone', `
    INSERT INTO phone_phones (phone_number, owner_id, name, is_setup, assigned)
    VALUES (?, ?, ?, 1, 1)`, ['555-0182', ID, 'Dean — personal']);

  await run('twitter', `
    INSERT INTO phone_twitter_accounts (phone_number, username, display_name, verified, created_at)
    VALUES (?, ?, ?, 0, ?)`, ['555-0182', '@deanhollis', 'Dean Hollis', daysAgo(120)]);
  await run('instagram', `
    INSERT INTO phone_instagram_accounts (phone_number, username, display_name, verified, created_at)
    VALUES (?, ?, ?, 0, ?)`, ['555-0182', 'dean.hollis', 'Dean Hollis', daysAgo(118)]);
  await run('darkchat', `
    INSERT INTO phone_darkchat_accounts (phone_number, username, created_at)
    VALUES (?, ?, ?)`, ['555-0182', 'nightshift', daysAgo(64)]);

  for (const r of REPORTS) {
    await run(`report ${r.type}`, `
      INSERT INTO apollo_reports
        (reporter_name, reporter_identifier, subject, message, type, status, claimed_by_name, closed_by_name, created_at, closed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`${user.firstname} ${user.lastname}`, ID, r.subject,
       'Seeded for development so the profile has history to display.',
       r.type, r.status, r.closer, r.closer, daysAgo(r.created), daysAgo(r.closed)]);
  }

  await run('flag (cleared)', `
    INSERT INTO flagged_users (license, flagged, reason, added_by, notify, admin_only, timestamp)
    VALUES (?, 0, ?, ?, 0, 0, ?)`,
    [LICENSE, 'Reported for reckless driving — reviewed, no action taken', 'dvzo', daysAgo(41)]);
  await run('flag (active)', `
    INSERT INTO flagged_users (license, flagged, reason, added_by, notify, admin_only, timestamp)
    VALUES (?, 1, ?, ?, 1, 0, ?)`,
    [LICENSE, 'Watch: repeated evidence-locker withdrawals', 'dvzo', daysAgo(9)]);

  await run('secondary job', 'INSERT INTO user_jobs (identifier, job, grade) VALUES (?, ?, ?)', [ID, 'mechanic', 2]);
  await run('mdt profile', 'INSERT INTO mdt_char_profiles (identifier) VALUES (?)', [ID]);

  for (const a of AUDIT) {
    await run(`audit "${a.action.slice(0, 12)}…"`, `
      INSERT INTO staff_audit_logs (performed_by, action, target, details, ip, created_at)
      VALUES ('dvzo', ?, ?, '{}', '127.0.0.1', ?)`, [a.action, ID, daysAgo(a.day)]);
  }

  await run('staff sit', `
    INSERT INTO staff_sits (staff_username, player_identifier, player_name, reason, outcome, started_at, ended_at, created_by)
    VALUES ('dvzo', ?, ?, ?, 'no_action', ?, ?, 'dvzo')`,
    [ID, `${user.firstname} ${user.lastname}`, 'Follow-up on reckless driving report',
     daysAgo(41), dt(Date.now() - 41 * 86400000 + 22 * 60000)]);

  console.log(`\nDone. Open /players/${encodeURIComponent(ID)} to view.\n`);
}

/** Same as wipe(), without the console noise, for the pre-seed clear. */
async function wipeQuiet() {
  const log = console.log;
  console.log = () => {};
  await wipe();
  console.log = log;
}

(async () => {
  try {
    if (WIPE) await wipe();
    else await seed();
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
