# FiveM Admin Panel

A web-based server management dashboard for ESX FiveM servers. Connects directly to your MySQL database.

---

## Requirements

- Node.js 18+
- Access to your FiveM MySQL database

---

## Setup (First Time)

### 1. Upload this folder to your VPS

```bash
# e.g. via scp or git
scp -r fivem-admin user@your-vps:/home/user/fivem-admin
```

### 2. Install dependencies

```bash
cd fivem-admin
npm run install:all
```

### 3. Configure environment

```bash
cd server
cp .env.example .env
nano .env
```

Fill in:
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=your_mysql_user
DB_PASS=your_mysql_password
DB_NAME=your_esx_database_name
JWT_SECRET=some_long_random_string_change_this
PORT=3001
```

### 4. Create your first admin account

```bash
cd server
node scripts/create-user.js
```

Follow the prompts. Set role to `admin`.

### 5. Build the frontend

```bash
cd ..
npm run build
```

### 6. Start the server

```bash
npm start
```

Visit: `http://your-vps-ip:3001`

---

## Adding More Staff

```bash
cd server
node scripts/create-user.js
```

Or log in as admin and go to **Staff Accounts** in the panel.

---

## Roles

| Role    | Can do                                      |
|---------|---------------------------------------------|
| viewer  | Browse players, vehicles, houses, jobs      |
| admin   | Everything above + edit money, job, manage staff |

---

## Running on startup (optional)

Install PM2:
```bash
npm install -g pm2
pm2 start server/index.js --name fivem-admin
pm2 save
pm2 startup
```

---

## Housing table

The panel auto-detects your housing table from:
- `player_houses`
- `owned_properties`  
- `housing`
- `esx_property_owned`

If yours is different, edit `server/routes/players.js` and update the `tablesToTry` array.

---

## Notes

- Staff accounts are stored in `server/data/staff.json` (NOT in your FiveM database)
- Tokens expire after 12 hours (staff must re-login)
- All edits (money, job) are logged to console
