// Staff accounts stored in server/data/staff.json (NOT in the FiveM DB)
// Run `node scripts/create-user.js` to bootstrap the first account

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const USERS_FILE = path.join(__dirname, 'data', 'staff.json');
const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

function loadUsers() {
  if (!fs.existsSync(USERS_FILE)) {
    fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
    fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2));
  }
  return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
}

function saveUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

async function createUser(username, password, role = 'viewer') {
  const users = loadUsers();
  if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
    throw new Error('User already exists');
  }
  const hash = await bcrypt.hash(password, 12);
  const user = {
    id: Date.now().toString(),
    username,
    password: hash,
    role,
    disabled: false,
    failedAttempts: 0,
    lockedUntil: null,
    discordId: null,
    discordUsername: null,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  saveUsers(users);
  return safeUser(user);
}

// Returns { user } on success, or { error, attemptsLeft?, until? } on failure
async function validateUser(username, password) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.username.toLowerCase() === username.toLowerCase());
  if (idx === -1) return { error: 'invalid' };

  const user = users[idx];

  if (user.disabled) return { error: 'disabled' };

  if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
    return { error: 'locked', until: user.lockedUntil };
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    const attempts = (user.failedAttempts || 0) + 1;
    users[idx].failedAttempts = attempts;
    if (attempts >= MAX_ATTEMPTS) {
      const until = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString();
      users[idx].lockedUntil = until;
      users[idx].failedAttempts = 0;
      saveUsers(users);
      return { error: 'locked', until };
    }
    saveUsers(users);
    return { error: 'invalid', attemptsLeft: MAX_ATTEMPTS - attempts };
  }

  // Success — reset counters
  users[idx].failedAttempts = 0;
  users[idx].lockedUntil = null;
  users[idx].revokedAt = null;
  saveUsers(users);
  return { user: safeUser(user) };
}

function findByDiscordId(discordId) {
  return loadUsers().find(u => u.discordId === discordId) || null;
}

function listUsers() {
  return loadUsers().map(u => ({
    id: u.id,
    username: u.username,
    role: u.role,
    disabled: u.disabled || false,
    lockedUntil: u.lockedUntil || null,
    discordId: u.discordId || null,
    discordUsername: u.discordUsername || null,
    createdAt: u.createdAt,
  }));
}

function updateUser(id, { role }) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) throw new Error('User not found');
  if (role) users[idx].role = role;
  saveUsers(users);
  return safeUser(users[idx]);
}

function toggleDisable(id) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) throw new Error('User not found');
  users[idx].disabled = !users[idx].disabled;
  // Clear lockout when re-enabling
  if (!users[idx].disabled) {
    users[idx].failedAttempts = 0;
    users[idx].lockedUntil = null;
  }
  saveUsers(users);
  return safeUser(users[idx]);
}

function unlockUser(id) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) throw new Error('User not found');
  users[idx].failedAttempts = 0;
  users[idx].lockedUntil = null;
  saveUsers(users);
  return safeUser(users[idx]);
}

function linkDiscord(id, discordId, discordUsername) {
  const users = loadUsers();
  // Ensure no other account already uses this Discord ID
  const conflict = users.find(u => u.discordId === discordId && u.id !== id);
  if (conflict) throw new Error(`Discord account already linked to ${conflict.username}`);
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) throw new Error('User not found');
  users[idx].discordId = discordId;
  users[idx].discordUsername = discordUsername;
  saveUsers(users);
  return safeUser(users[idx]);
}

function unlinkDiscord(id) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) throw new Error('User not found');
  users[idx].discordId = null;
  users[idx].discordUsername = null;
  saveUsers(users);
  return safeUser(users[idx]);
}

function deleteUser(id) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) throw new Error('User not found');
  if (users.length === 1) throw new Error('Cannot delete the last account');
  users.splice(idx, 1);
  saveUsers(users);
}

function revokeSession(id) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) throw new Error('User not found');
  users[idx].revokedAt = new Date().toISOString();
  saveUsers(users);
  return safeUser(users[idx]);
}

function safeUser(u) {
  return {
    id: u.id,
    username: u.username,
    role: u.role,
    disabled: u.disabled || false,
    lockedUntil: u.lockedUntil || null,
    revokedAt: u.revokedAt || null,
    discordId: u.discordId || null,
    discordUsername: u.discordUsername || null,
    createdAt: u.createdAt,
  };
}

function findById(id) {
  const u = loadUsers().find(u => u.id === id);
  return u ? safeUser(u) : null;
}

async function changePassword(id, currentPassword, newPassword) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) throw new Error('User not found');
  const valid = await bcrypt.compare(currentPassword, users[idx].password);
  if (!valid) throw new Error('Current password is incorrect');
  users[idx].password = await bcrypt.hash(newPassword, 12);
  saveUsers(users);
}

module.exports = {
  createUser, validateUser, findById, findByDiscordId,
  listUsers, updateUser, deleteUser,
  toggleDisable, unlockUser, linkDiscord, unlinkDiscord, changePassword,
  revokeSession,
};
