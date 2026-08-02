#!/usr/bin/env node
// Reset a staff account's password without knowing the current one.
//
//   node scripts/reset-password.js            # pick from a list
//   node scripts/reset-password.js <username>
//
// users.js `changePassword` deliberately requires the current password, which
// is no help to someone locked out. This is the out-of-band path: it proves
// nothing except filesystem access to staff.json, which is already the trust
// boundary for the whole account store.
//
// The password is only ever read from an interactive prompt with echo
// suppressed — never from argv, so it cannot leak into shell history, and
// never printed back.

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const bcrypt = require('bcryptjs');

const USERS_FILE = path.join(__dirname, '..', 'data', 'staff.json');
const BCRYPT_COST = 12;   // matches users.js
const MIN_LENGTH = 8;     // matches create-user.js

function loadUsers() {
  if (!fs.existsSync(USERS_FILE)) {
    console.error(`No staff file at ${USERS_FILE} — create an account first with scripts/create-user.js`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
}

/** Prompt with the typed characters hidden from the terminal. */
function askHidden(question) {
  return new Promise((resolve) => {
    const output = new (require('stream').Writable)({
      write(chunk, enc, cb) {
        // Let the prompt itself through, swallow everything typed after it.
        if (!output.muted) process.stdout.write(chunk, enc);
        cb();
      },
    });
    const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
    process.stdout.write(question);
    output.muted = true;
    rl.question('', (answer) => {
      output.muted = false;
      process.stdout.write('\n');
      rl.close();
      resolve(answer);
    });
  });
}

function askVisible(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a); }));
}

async function main() {
  const users = loadUsers();
  let username = process.argv[2];

  if (!username) {
    console.log('\nStaff accounts:\n');
    users.forEach((u, i) => {
      const flags = [u.disabled ? 'disabled' : null, u.lockedUntil ? 'locked' : null]
        .filter(Boolean).join(', ');
      console.log(`  ${i + 1}. ${u.username}  (${u.role})${flags ? `  [${flags}]` : ''}`);
    });
    const pick = (await askVisible('\nAccount (name or number): ')).trim();
    const byIndex = users[parseInt(pick, 10) - 1];
    username = byIndex ? byIndex.username : pick;
  }

  const idx = users.findIndex((u) => u.username.toLowerCase() === String(username).toLowerCase());
  if (idx === -1) {
    console.error(`No account named "${username}".`);
    process.exit(1);
  }

  const password = await askHidden(`New password for ${users[idx].username}: `);
  if (password.length < MIN_LENGTH) {
    console.error(`Password must be at least ${MIN_LENGTH} characters.`);
    process.exit(1);
  }
  const confirm = await askHidden('Confirm password: ');
  if (password !== confirm) {
    console.error('Passwords do not match — nothing changed.');
    process.exit(1);
  }

  users[idx].password = await bcrypt.hash(password, BCRYPT_COST);

  // Clear any lockout so the new password works immediately.
  users[idx].failedAttempts = 0;
  users[idx].lockedUntil = null;

  // Invalidate tokens issued before now. A password reset should end every
  // existing session, not just add a second valid credential.
  users[idx].revokedAt = new Date().toISOString();

  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));

  console.log(`\nPassword updated for ${users[idx].username} (${users[idx].role}).`);
  console.log('All existing sessions for this account have been signed out.');
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
