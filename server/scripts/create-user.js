#!/usr/bin/env node
// Run: node scripts/create-user.js
// Interactive script to create staff accounts

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const readline = require('readline');
const { createUser } = require('../users');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(res => rl.question(q, res));

async function main() {
  console.log('\n=== FiveM Admin Panel - Create Staff Account ===\n');
  const username = await ask('Username: ');
  const password = await ask('Password: ');
  const role = await ask('Role (admin/viewer) [default: viewer]: ') || 'viewer';

  if (!['admin', 'viewer'].includes(role)) {
    console.error('Role must be admin or viewer'); process.exit(1);
  }

  try {
    const user = await createUser(username.trim(), password.trim(), role.trim());
    console.log(`\n✅ Created user: ${user.username} (${user.role})`);
  } catch (err) {
    console.error('Error:', err.message);
  }
  rl.close();
}

main();
