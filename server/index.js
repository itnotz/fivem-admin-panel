require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');

const { auditLog } = require('./middleware');
const { ensureTables } = require('./lib/migrations');

// â”€â”€ Fail fast on an unsafe configuration rather than at request time â”€â”€
const WEAK_SECRETS = ['asjdhaksjdh123kjhasd987kjh', 'changeme', 'secret', 'CHANGE_ME_TO_A_LONG_RANDOM_STRING'];
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || WEAK_SECRETS.includes(process.env.JWT_SECRET)) {
  console.error('âŒ JWT_SECRET is missing, too short (<32 chars), or still the example value.');
  console.error('   Generate one with:  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3001;

// Restrict CORS to known origins; CORS_ORIGIN accepts a comma-separated list.
// Same-origin requests (the bundled frontend) send no Origin header and are allowed.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.set('trust proxy', 1);

// Security headers. The CSP allows the bundled frontend's own assets and inline
// styles (Tailwind/Vite) while blocking third-party script sources.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      // Stays 'self' only: country flags are vendored in client/public/flags
      // rather than fetched from a CDN, so no third-party image host is needed.
      imgSrc: ["'self'", 'data:', 'blob:'],
      fontSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  // served behind a TLS-terminating proxy; let the proxy own HSTS
  hsts: false,
  crossOriginEmbedderPolicy: false,
}));

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Not allowed by CORS'));
  },
}));
app.use(express.json());
app.use(auditLog);

app.use('/api/dashboard', require('./routes/dashboard'));
// Role-aware staffing view; shares the /api/dashboard prefix but owns /staff.
app.use('/api/dashboard', require('./routes/staff-dashboard'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/players', require('./routes/players'));
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/vehicles', require('./routes/vehicles'));
app.use('/api/houses', require('./routes/houses'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/flagged', require('./routes/flagged'));
app.use('/api/billing', require('./routes/billing'));
app.use('/api/logs', require('./routes/logs'));
app.use('/api/permissions', require('./routes/permissions'));
app.use('/api/sql-browser', require('./routes/sql-browser'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/content-audit', require('./routes/content-audit'));
app.use('/api/vehicle-catalog', require('./routes/vehicle-catalog'));
app.use('/api/phones',          require('./routes/phones'));
app.use('/api/addon-accounts',   require('./routes/addon-accounts'));
app.use('/api/player-outfits',   require('./routes/player-outfits'));
app.use('/api/phone-instagram',  require('./routes/phone-instagram'));
app.use('/api/phone-twitter',    require('./routes/phone-twitter'));
app.use('/api/phone-darkchat',   require('./routes/phone-darkchat'));
app.use('/api/phone-messages',      require('./routes/phone-messages'));
app.use('/api/phone-calls',         require('./routes/phone-calls'));
app.use('/api/gold-dealership',     require('./routes/gold-dealership'));
app.use('/api/platinum-dealership', require('./routes/platinum-dealership'));
app.use('/api/query-runner',        require('./routes/query-runner'));
app.use('/api/access-control',     require('./routes/access-control'));
app.use('/api/reports',            require('./routes/reports'));

// ── Reporting surfaces ──
app.use('/api/staff-report',       require('./routes/staff-report'));
app.use('/api/dossier',            require('./routes/dossier'));
app.use('/api/sits',               require('./routes/sits'));
app.use('/api/kpis',               require('./routes/kpis'));

// Serve React frontend (built to client/dist by Vite)
const clientBuild = path.join(__dirname, '../client/dist');
if (require('fs').existsSync(clientBuild)) {
  app.use(express.static(clientBuild));

  // The SPA fallback below answers anything static didn't match, which would
  // hand back index.html for a missing asset — a 200 full of HTML where an
  // image or script was expected. Fail those honestly so the client's own
  // error handling can run.
  // `.html` is included: express.static already serves index.html for "/", and
  // no SPA route ends in .html, so a request for one is asking for a file that
  // genuinely is not there.
  app.get(/\.(html|svg|png|jpe?g|gif|webp|ico|css|js|map|woff2?)$/i, (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.get('*', (req, res) => {
    res.sendFile(path.join(clientBuild, 'index.html'));
  });
}

// Panel-owned tables (staff_sits, staff_kpis). Non-fatal if it fails.
ensureTables();

app.listen(PORT, () => {
  console.log(`🚀 ORBIT staff panel running on http://localhost:${PORT}`);
});
