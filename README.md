# FiveM Admin Panel

A web dashboard for administering an ESX-based FiveM roleplay server — browse and edit players, vehicles, properties, jobs, finances and moderation records without touching SQL.

Built because moderating a roleplay server otherwise means running hand-written queries against a live production database, which is slow and easy to get wrong.

---

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 18, Vite, TanStack Query, Tailwind, Recharts |
| Backend | Node.js, Express, mysql2 |
| Auth | JWT (12h expiry, server-side revocation), bcrypt |
| Database | MySQL / MariaDB (the game server's own ESX schema) |
| Deployment | Docker + docker-compose, or PM2 |

---

## Features

**Player management** — searchable roster with filters, full character profiles, editable money/job/grade/group, inventory editing, vehicle assignment, secondary jobs, invoices, address and character state.

**Fleet & property** — vehicle catalog with garage/impound/stolen state, plate editing, trunk and glovebox contents, property ownership and for-sale listings.

**Moderation** — sanctions (verbal → kick → warning → ban) with durations, expiry, revocation and staff attribution; a flagged-user watchlist; and a player report queue with response-time statistics.

**Communications audit** — phone registry with linked social accounts (Twitter, Instagram, darkchat), messages and call history, for investigating in-character incidents.

**Database tooling** — a table browser with safe single-row editing, a saved-query library for common integrity checks (duplicate plates, orphaned vehicles, invalid JSON, suspicious balances), and a permission-gated read-only SQL runner.

**Staff & access control** — configurable roles with per-page permissions, account lockout, session revocation, and an audit log recording every mutation with before/after values.

---

## Security model

The panel connects to a live game database, so it's written defensively:

- **Authentication** — bcrypt (cost 12), JWT with expiry, per-account `revokedAt` so sessions can be killed server-side, login rate limiting plus per-account lockout after repeated failures.
- **Authorisation** — role→page permissions read from disk on every request, so changes apply without a restart. Privileged surfaces (SQL browser, query runner, sanctions, staff management) are individually gated.
- **SQL safety** — identifiers validated against `^[a-zA-Z0-9_]+$` before interpolation, values always parameterised. The query runner permits only `SELECT`/`SHOW`/`EXPLAIN`/`DESCRIBE` and rejects filesystem operations (`OUTFILE`, `DUMPFILE`, `LOAD_FILE`) that would otherwise escape a "read-only" query. Stacked statements are disabled at the driver.
- **Configuration** — the server refuses to boot if `JWT_SECRET` is missing, under 32 characters, or left at the example value. CORS is restricted by env var rather than open by default.
- **Least privilege** — intended to run as a MySQL user scoped to the ESX schema with no `FILE` privilege, so a compromise can't read credentials or write to the host.
- **Auditability** — every mutating request is logged with actor, target, before/after payload and IP; passwords are redacted.

---

## Setup

Requires Node.js 18+ and access to the ESX MySQL database.

```bash
npm run install:all

cd server
cp .env.example .env      # fill in DB credentials and a generated JWT_SECRET
```

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create the audit table:

```sql
CREATE TABLE IF NOT EXISTS staff_audit_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  performed_by VARCHAR(64) NOT NULL,
  action VARCHAR(255) NOT NULL,
  target VARCHAR(128) DEFAULT NULL,
  details TEXT DEFAULT NULL,
  ip VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
);
```

Create the first account, build, and run:

```bash
node scripts/create-user.js <username> <password> owner
cd .. && npm run build && npm start
```

The panel is served at `http://localhost:3001`.

---

## Development

```bash
npm run dev:server    # Express with reload
npm run dev:client    # Vite dev server
```

Mock data for local development (40 characters plus vehicles, invoices, sanctions, properties, reports and phones):

```bash
cd server
node scripts/seed-mock.js          # insert
node scripts/seed-mock.js --wipe   # remove
```

Seeded records use the identifier prefix `char1:MOCK`, so wiping never touches real player data.

---

## Schema compatibility

The panel targets a mature ESX server and expects tables beyond a vanilla install — among them `flagged_users`, `housing_v3`, `sanctions`, `apollo_reports`, `user_jobs` and the `phone_*` family. Pages whose tables are absent will error rather than silently show nothing; adapting to a different schema means editing the relevant file in `server/routes/`.

---

## Roles

Defined in `server/config/permissions.json` and editable in-panel. Shipped defaults: `owner`, `management`, `lead_developer`, `admin`, `senior_moderator`, `moderator` — each with its own page list and edit/delete capability. `owner` is marked `locked` and bypasses page checks.

---

## Notes

- Staff accounts live in `server/data/staff.json`, deliberately separate from the game database. At larger scale this should move to MySQL — it's read synchronously on each permission check.
- Serve behind a reverse proxy with TLS before exposing it publicly; there's no HTTPS termination built in.
