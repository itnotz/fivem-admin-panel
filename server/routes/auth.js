const express = require('express');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const rateLimit = require('express-rate-limit');

const PERMISSIONS_PATH = path.join(__dirname, '../config/permissions.json');
function getValidRoles() {
  try {
    if (fs.existsSync(PERMISSIONS_PATH)) {
      return Object.keys(JSON.parse(fs.readFileSync(PERMISSIONS_PATH, 'utf8')));
    }
  } catch {}
  return ['admin', 'management', 'viewer'];
}
const {
  validateUser, findById, findByDiscordId,
  listUsers, createUser, updateUser, deleteUser,
  toggleDisable, unlockUser, linkDiscord, unlinkDiscord, changePassword,
} = require('../users');
const { authMiddleware, requirePage, logDirect } = require('../middleware');
const staffOnly = requirePage('access-control');
require('dotenv').config();

const router = express.Router();

// ── Rate limiter: 10 attempts per IP per 15 min on login ──
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
  },
});

// ── POST /api/auth/login ──
router.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: 'Username and password required' });

  const result = await validateUser(username, password);

  if (result.error === 'disabled') {
    logDirect(username, 'Failed login — account disabled', null, {}, req.ip);
    return res.status(403).json({ error: 'This account has been disabled. Contact management.' });
  }

  if (result.error === 'locked') {
    const mins = Math.ceil((new Date(result.until) - Date.now()) / 60000);
    logDirect(username, 'Failed login — account locked', null, { until: result.until }, req.ip);
    return res.status(429).json({
      error: `Account locked after too many failed attempts. Try again in ${mins} minute${mins !== 1 ? 's' : ''}.`,
    });
  }

  if (result.error === 'invalid') {
    logDirect(username, 'Failed login — invalid credentials', null, { attemptsLeft: result.attemptsLeft }, req.ip);
    const warn = result.attemptsLeft !== undefined && result.attemptsLeft <= 2
      ? ` ${result.attemptsLeft} attempt${result.attemptsLeft !== 1 ? 's' : ''} left before lockout.`
      : '';
    return res.status(401).json({ error: `Invalid username or password.${warn}` });
  }

  const { user } = result;
  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  );
  logDirect(user.username, 'Staff login', null, { role: user.role }, req.ip);
  res.json({ token, user });
});

// ── GET /api/auth/me — returns fresh user from DB + new token with current role ──
router.get('/me', authMiddleware, (req, res) => {
  const fresh = findById(req.user.id);
  if (!fresh) return res.status(401).json({ error: 'Account not found' });
  if (fresh.disabled) return res.status(403).json({ error: 'Account disabled' });
  const token = jwt.sign(
    { id: fresh.id, username: fresh.username, role: fresh.role },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  );
  res.json({ user: fresh, token });
});

// ── PUT /api/auth/password — change own password ──
router.put('/password', authMiddleware, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Both current and new password are required' });
  if (newPassword.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
  try {
    await changePassword(req.user.id, currentPassword, newPassword);
    logDirect(req.user.username, 'Changed own password', null, {}, req.ip);
    res.json({ ok: true });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ── GET /api/auth/staff ──
router.get('/staff', authMiddleware, staffOnly, (req, res) => res.json(listUsers()));

// ── POST /api/auth/staff — create account ──
router.post('/staff', authMiddleware, staffOnly, async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  if (!getValidRoles().includes(role)) return res.status(400).json({ error: 'Invalid role' });
  try {
    const user = await createUser(username, password, role);
    res.json(user);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ── PUT /api/auth/staff/:id — update role ──
router.put('/staff/:id', authMiddleware, staffOnly, async (req, res) => {
  const { role } = req.body;
  if (!getValidRoles().includes(role)) return res.status(400).json({ error: 'Invalid role' });
  try { res.json(updateUser(req.params.id, { role })); }
  catch (err) { res.status(400).json({ error: err.message }); }
});

// ── PATCH /api/auth/staff/:id/disable — toggle disabled ──
router.patch('/staff/:id/disable', authMiddleware, staffOnly, (req, res) => {
  // Locking yourself out is never intentional, and if you're the last owner it
  // leaves nobody able to re-enable anyone.
  if (req.params.id === String(req.user.id)) {
    return res.status(400).json({ error: 'You cannot disable your own account.' });
  }

  try {
    const user = toggleDisable(req.params.id);
    logDirect(req.user?.username, user.disabled ? 'Disabled staff account' : 'Enabled staff account', user.username, {}, req.ip);
    res.json(user);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ── PATCH /api/auth/staff/:id/unlock — clear lockout ──
router.patch('/staff/:id/unlock', authMiddleware, staffOnly, (req, res) => {
  try {
    const user = unlockUser(req.params.id);
    logDirect(req.user?.username, 'Unlocked staff account', user.username, {}, req.ip);
    res.json(user);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ── POST /api/auth/staff/:id/discord — link Discord ID ──
router.post('/staff/:id/discord', authMiddleware, staffOnly, (req, res) => {
  const { discordId, discordUsername } = req.body;
  if (!discordId) return res.status(400).json({ error: 'discordId required' });
  try {
    const user = linkDiscord(req.params.id, String(discordId), discordUsername || discordId);
    logDirect(req.user?.username, 'Linked Discord account', user.username, { discordUsername: user.discordUsername }, req.ip);
    res.json(user);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ── DELETE /api/auth/staff/:id/discord — unlink Discord ──
router.delete('/staff/:id/discord', authMiddleware, staffOnly, (req, res) => {
  try {
    const user = unlinkDiscord(req.params.id);
    logDirect(req.user?.username, 'Unlinked Discord account', user.username, {}, req.ip);
    res.json(user);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ── DELETE /api/auth/staff/:id ──
router.delete('/staff/:id', authMiddleware, staffOnly, async (req, res) => {
  if (req.params.id === String(req.user.id)) {
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }

  // Never leave the panel without an owner who can restore access
  const owners = listUsers().filter(u => u.role === 'owner' && !u.disabled);
  const target = listUsers().find(u => String(u.id) === String(req.params.id));
  if (target?.role === 'owner' && owners.length <= 1) {
    return res.status(400).json({ error: 'Cannot remove the last active owner.' });
  }

  try {
    deleteUser(req.params.id);
    logDirect(req.user?.username, 'Deleted staff account', target?.username, {}, req.ip);
    res.json({ success: true });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ────────────────────────────────────────────────────────────
// Discord OAuth2
// ────────────────────────────────────────────────────────────

// ── GET /api/auth/discord — kick off OAuth flow ──
router.get('/discord', (req, res) => {
  const { DISCORD_CLIENT_ID, DISCORD_REDIRECT_URI } = process.env;
  if (!DISCORD_CLIENT_ID || !DISCORD_REDIRECT_URI) {
    return res.status(503).json({ error: 'Discord OAuth not configured' });
  }
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: DISCORD_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify',
  });
  res.redirect(`https://discord.com/api/oauth2/authorize?${params}`);
});

// ── GET /api/auth/discord/callback ──
router.get('/discord/callback', async (req, res) => {
  const { code } = req.query;
  const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_REDIRECT_URI } = process.env;

  if (!code) return res.redirect('/login?discord_error=no_code');
  if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET || !DISCORD_REDIRECT_URI) {
    return res.redirect('/login?discord_error=not_configured');
  }

  try {
    // Exchange code for access token
    const tokenRes = await axios.post(
      'https://discord.com/api/oauth2/token',
      new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: DISCORD_REDIRECT_URI,
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const accessToken = tokenRes.data.access_token;

    // Fetch Discord user
    const userRes = await axios.get('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const discordUser = userRes.data;

    // Find linked staff account
    console.log(`[Discord OAuth] Returned ID: ${discordUser.id} | Username: ${discordUser.username}`);
    const staff = findByDiscordId(discordUser.id);
    if (!staff) {
      return res.redirect(`/login?discord_error=not_linked&discord_id=${discordUser.id}&discord_user=${encodeURIComponent(discordUser.username)}`);
    }
    if (staff.disabled) {
      return res.redirect(`/login?discord_error=disabled`);
    }

    // Issue JWT
    const token = jwt.sign(
      { id: staff.id, username: staff.username, role: staff.role },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    logDirect(staff.username, 'Staff login via Discord', null, { role: staff.role, discord: discordUser.username }, req.ip);

    // Redirect back to frontend with token
    const params = new URLSearchParams({
      discord_token: token,
      username: staff.username,
      role: staff.role,
    });
    res.redirect(`/login?${params}`);
  } catch (err) {
    console.error('Discord OAuth error:', err.response?.data || err.message);
    res.redirect('/login?discord_error=oauth_failed');
  }
});

module.exports = router;
