# Database seed

Drop a `.sql` dump in **this folder** and it will be imported automatically the
**first** time the stack starts (while the `dbdata` volume is still empty).

- The dump should create/select the database named in your `.env` `DB_NAME`
  (default `esxlegacy_e86371`). A standard `mysqldump`/HeidiSQL export with
  `CREATE DATABASE ... USE ...` at the top works as-is.
- `.sql` files here are git-ignored, so your data never gets committed.

To re-import from scratch later, wipe the database volume and bring it back up:

```bash
docker compose down
docker volume rm fivem-admin_dbdata   # name may vary; check `docker volume ls`
docker compose up -d --build
```
