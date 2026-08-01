#!/usr/bin/env node
// Populate the database with mock data for development.
//
//   node scripts/seed-mock.js          insert mock data
//   node scripts/seed-mock.js --wipe   remove previously inserted mock data
//
// Every mock character uses the identifier prefix `char1:MOCK` so the seed can
// be removed again without touching real player data.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../db');

const PREFIX = 'MOCK';
const COUNT = 40;

const FIRST = ['James','Maria','Dmitri','Aisha','Liam','Sofia','Kwame','Elena','Marcus','Yuki',
  'Tariq','Nadia','Oscar','Priya','Ivan','Chloe','Andre','Fatima','Diego','Hana',
  'Boris','Layla','Felix','Zara','Mateo','Ingrid','Rashid','Nina','Caleb','Freya',
  'Hugo','Amara','Viktor','Sana','Louis','Mila','Omar','Tessa','Ruben','Katya'];

const LAST = ['Whitmore','Delgado','Petrov','Osei','Kavanagh','Ricci','Mensah','Novak','Bishop','Tanaka',
  'Haddad','Rahman','Lindqvist','Chaudhary','Sokolov','Beaumont','Okafor','Aziz','Marchetti','Watanabe',
  'Volkov','Nasser','Braun','Sultana','Alvarez','Dahl','Karim','Rossi','Fletcher','Berg',
  'Moreau','Diallo','Ivanov','Mahmood','Girard','Novakova','Farouk','Vos','Castillo','Orlova'];

const JOBS = [
  ['unemployed', 0], ['police', 0], ['police', 2], ['police', 4],
  ['ambulance', 0], ['ambulance', 3], ['mechanic', 0], ['mechanic', 2],
  ['taxi', 0], ['fisherman', 0], ['reporter', 0], ['realestateagent', 0],
];

const GROUPS = ['user','user','user','user','user','user','user','user','admin','mod'];

const MODELS = ['sultan','futo','blista','elegy2','kuruma','sentinel','buffalo3','dominator',
  'penumbra','jester3','comet2','banshee','sabregt','tailgater','schafter2','oracle2',
  'zion','felon','ninef','carbonizzare','massacro','feltzer2','rapidgt','surano'];

const STREETS = ['Vinewood Blvd','Mirror Park Blvd','Alta St','Power St','Grove St',
  'Rockford Dr','Del Perro Fwy','Sandy Shores Ave','Paleto Blvd','Elgin Ave'];

const FLAG_REASONS = [
  'Suspicious money gain — flagged by anticheat',
  'Reported for RDM by multiple players',
  'Duplicate vehicle spawn detected',
  'Under review: possible exploit usage',
  'Repeated NLR violations',
];

const SANCTION_REASONS = {
  verbal: [
    'Minor RP break — advised on server rules',
    'Failure to value life during a traffic stop',
    'Spoken to about OOC chatter in-character',
    'Reminded about NLR after respawning at scene',
  ],
  kick: [
    'AFK in a public roleplay zone',
    'Mic spam in proximity chat',
    'Refusing to comply with staff instruction',
    'Disruptive behaviour during an active scene',
  ],
  warning: [
    'Random deathmatch — no prior interaction',
    'Vehicle deathmatch outside of active RP',
    'Metagaming: acting on stream information',
    'Powergaming during a robbery scenario',
    'Combat logging while detained by police',
    'Fail RP — driving off a cliff to escape',
  ],
  ban: [
    'Cheat software detected by anticheat',
    'Exploiting a duplication bug for money',
    'Repeated RDM after multiple warnings',
    'Toxicity and harassment towards other players',
    'Advertising another server in OOC chat',
    'Ban evasion on an alternate account',
  ],
};

const SANCTION_DURATIONS = {
  verbal: ['-'],
  kick: ['-'],
  warning: ['3 days', '7 days', '14 days', '30 days'],
  ban: ['7 days', '14 days', '30 days', '90 days', 'Permanent', 'Permanent'],
};

const REPORT_TYPES = ['Player Report','Bug Report','Stuck','Refund Request','Staff Complaint'];
const REPORT_SUBJECTS = [
  'Player driving into peds on purpose',
  'Vehicle vanished after garage store',
  'Stuck under the map near Legion',
  'Lost items after server restart',
  'Combat logging during robbery',
  'Cannot access apartment door',
];

const STAFF = ['dvzo','Marcus_Reid','Elena_Vasquez','(Self-Closed)'];

const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const int = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function plate() {
  const L = 'ABCDEFGHIJKLMNPQRSTUVWXYZ';
  const N = '0123456789';
  let p = '';
  for (let i = 0; i < 2; i++) p += L[int(0, L.length - 1)];
  for (let i = 0; i < 3; i++) p += N[int(0, 9)];
  for (let i = 0; i < 3; i++) p += L[int(0, L.length - 1)];
  return p;
}

function daysAgo(d) {
  return new Date(Date.now() - d * 86400000).toISOString().slice(0, 19).replace('T', ' ');
}

async function wipe() {
  console.log('Removing mock data...');
  const like = [`char1:${PREFIX}%`];
  await db.query('DELETE FROM owned_vehicles WHERE owner LIKE ?', like);
  await db.query('DELETE FROM billing WHERE identifier LIKE ?', like);
  await db.query('DELETE FROM user_jobs WHERE identifier LIKE ?', like);
  await db.query('DELETE FROM mdt_char_profiles WHERE identifier LIKE ?', like);
  await db.query('DELETE FROM phone_phones WHERE owner_id LIKE ?', like);
  await db.query('DELETE FROM sanctions WHERE identifier LIKE ?', like);
  await db.query('DELETE FROM flagged_users WHERE license LIKE ?', [`license:${PREFIX}%`]);
  await db.query('DELETE FROM users_identifiers WHERE license_hash LIKE ?', [`${PREFIX}%`]);
  await db.query('DELETE FROM housing_v3 WHERE houseId LIKE ?', [`${PREFIX}%`]);
  await db.query("DELETE FROM apollo_reports WHERE reporter_identifier LIKE ?", like);
  await db.query('DELETE FROM users WHERE identifier LIKE ?', like);
  console.log('Mock data removed.');
}

async function seed() {
  console.log(`Seeding ${COUNT} mock characters...`);

  const identifiers = [];

  for (let i = 0; i < COUNT; i++) {
    const hash = `${PREFIX}${String(i).padStart(3, '0')}${'a1b2c3d4e5f6'.repeat(2)}`.slice(0, 40);
    const identifier = `char1:${hash}`;
    const firstname = FIRST[i % FIRST.length];
    const lastname = LAST[(i * 7) % LAST.length];
    const [job, grade] = rand(JOBS);
    const group = rand(GROUPS);

    const accounts = JSON.stringify({
      money: int(0, 25000),
      bank: int(1000, i < 3 ? 400000000 : 900000), // a few whales for the "high balances" query
      black_money: int(0, 50000),
    });

    const lastSeen = daysAgo(int(0, 45));
    const created = daysAgo(int(46, 400));
    const dob = `${int(1975, 2004)}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 28)).padStart(2, '0')}`;

    identifiers.push({ identifier, hash, firstname, lastname, job });

    await db.query(
      `INSERT INTO users
        (identifier, ssn, accounts, \`group\`, inventory, job, job_grade, firstname, lastname,
         dateofbirth, sex, height, last_seen, created_at, phone_number, disabled, metadata)
       VALUES (?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}')
       ON DUPLICATE KEY UPDATE last_seen = VALUES(last_seen)`,
      [identifier, `${int(100, 999)}${int(10, 99)}${int(1000, 9999)}`, accounts, group,
       job, grade, firstname, lastname, dob,
       rand(['m', 'f']), int(160, 200), lastSeen, created,
       `${int(100, 999)}-${int(1000, 9999)}`, i % 17 === 0 ? 1 : 0]
    );

    // identifiers / connection history
    for (let k = 0; k < int(1, 3); k++) {
      await db.query(
        'INSERT INTO users_identifiers (license_hash, ip, discord, last_seen) VALUES (?, ?, ?, ?)',
        [hash, `${int(24, 199)}.${int(0, 255)}.${int(0, 255)}.${int(1, 254)}`,
         `${int(100000000000000000, 999999999999999999)}`, lastSeen]
      );
    }

    // MDT profile for roughly half
    if (i % 2 === 0) {
      await db.query(
        'INSERT IGNORE INTO mdt_char_profiles (identifier, photoId, notes) VALUES (?, ?, ?)',
        [identifier, `mugshot_${i}.png`, 'Auto-generated mock profile.']
      );
    }

    // phone
    await db.query('INSERT INTO phone_phones (phone_number, owner_id) VALUES (?, ?)',
      [`${int(100, 999)}-${int(1000, 9999)}`, identifier]);

    // vehicles
    for (let v = 0; v < int(0, 4); v++) {
      const model = rand(MODELS);
      await db.query(
        `INSERT IGNORE INTO owned_vehicles
          (owner, plate, vehicle, type, job, stored, parking, mileage, glovebox, trunk)
         VALUES (?, ?, ?, 'car', NULL, ?, ?, ?, '[]', '[]')`,
        [identifier, plate(),
         JSON.stringify({ model, plate: plate(), engineHealth: int(200, 1000), bodyHealth: int(200, 1000), fuelLevel: int(10, 100), color1: int(0, 150), color2: int(0, 150) }),
         int(0, 1), rand(['Legion Square','Pillbox','Sandy Shores','Paleto Bay']), int(0, 90000) / 10]
      );
    }

    // secondary jobs
    if (i % 4 === 0) {
      const [sjob, sgrade] = rand(JOBS);
      await db.query(
        'INSERT IGNORE INTO user_jobs (identifier, job, grade) VALUES (?, ?, ?)',
        [identifier, sjob, sgrade]
      );
    }

    // invoices
    for (let b = 0; b < int(0, 3); b++) {
      await db.query(
        'INSERT INTO billing (identifier, sender, target_type, target, label, amount) VALUES (?, ?, ?, ?, ?, ?)',
        [identifier, rand(identifiers).identifier || identifier, 'player', identifier,
         rand(['Speeding fine','Repair bill','Medical bill','Parking ticket','Towing fee']), int(150, 8500)]
      );
    }
  }

  // flagged users
  for (let i = 0; i < 12; i++) {
    const t = rand(identifiers);
    await db.query(
      `INSERT INTO flagged_users (license, flagged, reason, added_by, notify, admin_only, timestamp)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [`license:${t.hash}`, rand([1, 1, 2, 0]), rand(FLAG_REASONS), rand(STAFF), int(0, 1), i % 5 === 0 ? 1 : 0, daysAgo(int(0, 30))]
    );
  }

  // housing
  for (let i = 0; i < 20; i++) {
    const owned = i % 3 !== 0;
    const t = rand(identifiers);
    await db.query(
      `INSERT IGNORE INTO housing_v3 (houseId, locked, houseInfo, salesInfo, ownerInfo, houseKeys, shell, lastEntry, lastupdate)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`${PREFIX}_house_${i}`, int(0, 1),
       JSON.stringify({ streetName: rand(STREETS), houseNumber: int(1, 400), forSale: !owned, price: int(85000, 1600000) }),
       JSON.stringify({ price: int(85000, 1600000), forSale: !owned }),
       owned ? JSON.stringify({ identifier: t.identifier, name: `${t.firstname} ${t.lastname}` }) : null,
       JSON.stringify([]), rand(['Mid_Apartment','Low_Apartment','High_Apartment','Trailer']),
       daysAgo(int(0, 30)), daysAgo(int(0, 10))]
    );
  }

  // sanctions — weighted so warnings/verbals outnumber bans, as on a real server
  const typePool = ['verbal','verbal','verbal','kick','kick','kick','kick',
                    'warning','warning','warning','warning','warning','warning','ban','ban','ban'];

  for (let i = 0; i < 45; i++) {
    const t = rand(identifiers);
    const type = rand(typePool);
    const duration = rand(SANCTION_DURATIONS[type]);
    const createdDays = int(0, 60);
    const created = daysAgo(createdDays);

    // permanent/instant sanctions never expire; timed ones expire from issue date
    let expires = null;
    const days = parseInt(duration);
    if (!isNaN(days)) {
      const expiryDay = createdDays - days;
      expires = daysAgo(expiryDay);
    }

    // a handful expire within the next 24h so the "Expiring Soon" stat isn't 0
    if (i < 3 && type !== 'verbal' && type !== 'kick') {
      expires = new Date(Date.now() + int(2, 22) * 3600000).toISOString().slice(0, 19).replace('T', ' ');
    }

    let status = 'active';
    if (i % 9 === 0) status = 'revoked';
    else if (type === 'kick' || type === 'verbal') status = 'expired';
    else if (expires && new Date(expires) < new Date()) status = 'expired';

    await db.query(
      `INSERT INTO sanctions
        (identifier, type, reason, duration, issued_by, status, created_at, expires_at, revoked_by, revoked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [t.identifier, type, rand(SANCTION_REASONS[type]), duration, rand(STAFF.filter(s => s !== '(Self-Closed)')),
       status, created, expires,
       status === 'revoked' ? rand(STAFF.filter(s => s !== '(Self-Closed)')) : null,
       status === 'revoked' ? daysAgo(int(0, createdDays)) : null]
    );
  }

  // reports
  for (let i = 0; i < 35; i++) {
    const t = rand(identifiers);
    const closed = i % 3 !== 0;
    const created = daysAgo(int(0, 20));
    await db.query(
      `INSERT INTO apollo_reports
        (reporter_name, reporter_identifier, subject, message, type, status, claimed_by_name, closed_by_name, created_at, closed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`${t.firstname} ${t.lastname}`, t.identifier, rand(REPORT_SUBJECTS),
       'Mock report body generated for development.', rand(REPORT_TYPES),
       closed ? 'closed' : 'open', closed ? rand(STAFF) : null, closed ? rand(STAFF) : null,
       created, closed ? daysAgo(int(0, 19)) : null]
    );
  }

  console.log(`Done. ${COUNT} characters, plus vehicles, invoices, flags, houses and reports.`);
}

(async () => {
  try {
    if (process.argv.includes('--wipe')) {
      await wipe();
    } else {
      await seed();
    }
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  }
  process.exit();
})();
