#!/usr/bin/env node
// Create a staff account.
//
//   Interactive:     node scripts/create-user.js
//   Non-interactive: node scripts/create-user.js <username> <password> <role>
//
// Valid roles are read from config/permissions.json.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { createUser } = require('../users');

const PERMISSIONS_PATH = path.join(__dirname, '..', 'config', 'permissions.json');

function validRoles() {
  try {
    return Object.keys(JSON.parse(fs.readFileSync(PERMISSIONS_PATH, 'utf8')));
  } catch {
    return ['owner', 'management', 'admin', 'viewer'];
  }
}

async function main() {
  const roles = validRoles();
  const [argUser, argPass, argRole] = process.argv.slice(2);

  let username = argUser;
  let password = argPass;
  let role = argRole;

  if (!username || !password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const ask = (q) => new Promise(res => rl.question(q, res));

    console.log('\n=== FiveM Admin Panel - Create Staff Account ===\n');
    console.log(`Available roles: ${roles.join(', ')}\n`);

    username = username || (await ask('Username: '));
    password = password || (await ask('Password: '));
    role = role || (await ask(`Role [default: viewer]: `)) || 'viewer';

    rl.close();
  }

  role = (role || 'viewer').trim();

  if (!roles.includes(role)) {
    console.error(`Role must be one of: ${roles.join(', ')}`);
    process.exit(1);
  }

  if (!username?.trim() || !password?.trim()) {
    console.error('Username and password are required.');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  try {
    const user = await createUser(username.trim(), password, role);
    console.log(`\nCreated user: ${user.username} (${user.role})`);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

main();
