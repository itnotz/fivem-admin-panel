# Deploying the FiveM Admin Panel (24/7, no PC needed)

This runs the **whole stack** — the panel, its MariaDB database, and the
Cloudflare tunnel — on one always-on machine, as background containers. Once it's
up, your own PC can stay off.

There are three pieces, all defined in [`docker-compose.yml`](docker-compose.yml):

| Service | What it is |
|---|---|
| `db` | MariaDB. Imports any `.sql` in `db/init/` on first start. Data persists in a volume. |
| `app` | The Node panel (serves the built Vue UI + API) on internal port `3001`. |
| `cloudflared` | Cloudflare Tunnel connector. Publishes the panel at your domain — no open ports. |

---

## 1. Get a server

Any always-on Linux box works (~$5/month): Hetzner, DigitalOcean, Contabo, etc.
1 vCPU / 1–2 GB RAM is plenty. Install Docker:

```bash
curl -fsSL https://get.docker.com | sh
```

## 2. Get the code

```bash
git clone https://github.com/itnotz/fivem-admin-panel.git
cd fivem-admin-panel
```

## 3. Add your database

Copy your `.sql` dump into `db/init/` (it auto-imports on first start):

```bash
cp /path/to/your-dump.sql db/init/
```

(If you skip this, you get an empty database with the schema your dump would have
created — the panel still runs, just with no data.)

## 4. Configure secrets

```bash
cp .env.example .env
nano .env
```

Set:
- `DB_NAME` — must match the database your dump creates (default `esxlegacy_e86371`).
- `DB_PASS` — a strong password (also becomes the MariaDB root password).
- `JWT_SECRET` — a long random string (`openssl rand -hex 32`).
- `TUNNEL_TOKEN` — see step 5.

## 5. Create the Cloudflare tunnel

In the Cloudflare dashboard → **Zero Trust → Networks → Tunnels**:

1. **Create a tunnel** (or reuse your existing "Staff Panel" tunnel).
2. From the **Install connector** screen, copy the **token** → paste into `.env` as `TUNNEL_TOKEN`.
3. Under the tunnel's **Public Hostname**, add:
   - **Subdomain/Domain**: e.g. `admin` / `itnotz.com`
   - **Service**: `HTTP` → `app:3001`  ← the compose service name + port

> Reusing the "Staff Panel" tunnel that currently points at your PC? Just change its
> Public Hostname service to `http://app:3001`, and **stop the connector on your PC**
> (`Stop-Service Cloudflared`) so only the VPS serves it.

## 6. Launch

```bash
docker compose up -d --build
```

Check it:
```bash
docker compose ps
docker compose logs -f app          # expect: MySQL connected + panel running
curl -I http://localhost:3001       # expect: HTTP/1.1 200
```

Then open your domain (e.g. `https://admin.itnotz.com`).

## 7. Create your first admin login

```bash
docker compose exec app node scripts/create-user.js
```

Follow the prompts; set the role to `admin`.

---

## Updating later

```bash
git pull
docker compose up -d --build        # rebuilds app + client, restarts
```

## Common commands

```bash
docker compose ps                 # status
docker compose logs -f app        # app logs
docker compose restart app        # restart just the panel
docker compose down               # stop everything (keeps data volumes)
```

## Notes

- The panel is **not** exposed on a public port — only Cloudflare reaches it
  (host port `3001` is bound to `127.0.0.1` for local testing only). For an extra
  lock, put **Cloudflare Access** in front of the hostname so only approved emails
  can load the login page.
- Staff accounts (password hashes) live in the `staffdata` volume, not in git.
- Re-importing the DB: see [`db/init/README.md`](db/init/README.md).
