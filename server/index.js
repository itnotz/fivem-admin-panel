require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const { auditLog } = require('./middleware');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(auditLog);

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

// Serve Vue frontend (built to client/dist by Vite)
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
