require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const { auditLog } = require('./middleware');

const app = express();
const PORT = process.env.PORT || 3001;

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());
app.use(auditLog);

app.use('/api/dashboard', require('./routes/dashboard'));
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

// Serve React frontend (built to client/dist by Vite)
const clientBuild = path.join(__dirname, '../client/dist');
if (require('fs').existsSync(clientBuild)) {
  app.use(express.static(clientBuild));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientBuild, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`🚀 FiveM Admin Panel running on http://localhost:${PORT}`);
});
