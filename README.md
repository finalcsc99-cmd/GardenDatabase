# Garden Management System website

**Purpose:** A public showcase site for Elizabeth's school database project (Garden Management System): ER and schema diagrams, the MySQL schema and data, all 16 search queries with results, 6 views, indexes, and an in-browser SQL playground. Hosted on Vercel. Navy and pink theme.

**Status (2026-12-07): LIVE and PUBLIC at https://csc436-gardendatabase.vercel.app** (green theme + shared-database Save button live) (the link to share and submit).

- Vercel account: `finalcsc99-3828`, team **CSCFinal** (`cscf-inal`), project **`csc436.gardendatabase`**. This folder is linked to it (`.vercel/`, `.env.local`; both are excluded from uploads).
- Public: Vercel Authentication (Deployment Protection) was **turned off** for this project so anyone can view it without logging in. Turn it back on under Settings → Deployment Protection if ever needed.
- The old temporary link `rapid-cypress-xmfhybe.tmp.now` is **dead (404)**. Don't use it.
- Removed a broken domain `csc346.gardendatabase` (typo, no TLD) and the redirect that pointed the `.vercel.app` address at it.
- The other project in the team, `garden_database` (GitHub `finalcsc99-cmd/GardenDatabase`, `gardendatabase.vercel.app`), shows a 404. Untouched.

## Garden Manager app (`/app`)
`public/app.html` is the interactive interface: add, edit and delete rows in all 17 tables, foreign-key dropdowns, live views, a SQL console, and a log showing the exact SQL each action ran. It picks its database automatically:

- **Live MySQL mode**: when served by `server/app.py` (Flask + mysql-connector) on the same laptop as MySQL. Changes go into `garden_management_system` and show up in MySQL Workbench.
  ```sh
  pip install -r server/requirements.txt
  python server/app.py --init   # first time: builds the database from the project .sql (asks for the MySQL password)
  python server/app.py          # later runs; open http://localhost:5000/app
  ```
  The Gardens, Markets and Workers pages are also served by Flask at `/garden-pages/html/gardens.html`, `/garden-pages/html/markets.html` and `/garden-pages/html/workers.html`. The Overview page links to them when opened on localhost, and each page links back to Overview. The Workers page polls MySQL for changes and saves added or removed phone numbers and addresses directly to the database.
- **Browser mode**: anywhere else (e.g. the Vercel site). A SQLite copy runs in the browser tab and is saved in localStorage. **Reset database** restores the sample data. Add `?mode=browser` to force this mode.

## Where things are
| Path | What |
|---|---|
| `public/` | The deployed static site (Vercel serves this folder) |
| `public/index.html` | **Generated**. Don't edit by hand; edit `build/template.html` |
| `public/assets/` | Diagrams (`er.webp`, `schema.webp`), sql.js engine, `sqlite-setup.sql` |
| `public/files/` | Original uploads: `Garden_Management_SQL_base.sql`, `Garden_management_SQL_queries.txt` |
| `build/build.js` | Parses queries/views from the .sql, runs them in SQLite, fills in results |
| `build/template.html` | Page layout, styles (navy/pink colors in `:root`), playground JS |
| `build/sqlite-setup.sql` | SQLite translation of the MySQL script (used by the playground and the build) |
| `vercel.json` | Static site, output dir `public`, no build step on Vercel |
| `pages/html/` | Gardens, Markets and Workers pages |
| `pages/css/` | Shared and page-specific stylesheets |
| `pages/js/` | Shared database and live-update code, plus page scripts |
| `pages/assets/` | Page-specific image and SVG assets |
| `pages/text/` | Supporting text files |

Source uploads: `~/docs/.uploads/20261206-220320-*`.

## Decisions
- Queries are taken from the **.sql file**, because query 14 in the .txt joins on `HARVEST.p_ID`, which doesn't exist. The .sql version (`p.product_id = h.plant_product_id`) works.
- The playground uses SQLite (sql.js) in the browser: no server, no DB password, nothing saved. The page notes the MySQL-to-SQLite differences (`CONCAT`, `GROUP_CONCAT ... SEPARATOR`, inline FK, no `USE`/`SHOW`/`EXPLAIN`).
- The diagrams are posted as uploaded. They still show HORTICULTURE / TRAINING tables that aren't in the SQL.
- The sample data is fictional, so it's fine to publish.

## How to update / deploy
```sh
cd ~/projects/garden-management-site/build
npm install          # first time only (installs sql.js for the build)
node build.js        # regenerates public/index.html; prints row counts per query
cd ..
vercel whoami        # should say finalcsc99-3828; if not: vercel login
vercel deploy --prod # deploys to https://csc436-gardendatabase.vercel.app
```
Vercel CLI is installed at `~/.local/bin/vercel` (v68.6.0; installed with `npm install -g --prefix ~/.local vercel@latest`).

If you change the .sql file, update `build/sqlite-setup.sql` to match, then rebuild.

## Next steps / open questions
- [x] Claim, log in, deploy to `csc436-gardendatabase.vercel.app`, make it public
- [ ] Optional: delete or fix the unused `garden_database` project
- [ ] Optional: add course number to the hero (`build/template.html`)
- [ ] Optional: update the diagrams to match the final SQL (remove the horticulture tables, stall_id key)

## Live MySQL (online database)
The site runs on a real online MySQL-compatible database: **TiDB Cloud Starter** (free tier, TiDB v8.5.3 = MySQL 8.0, region Tokyo `ap-northeast-1`), database `garden_management_system`, loaded from `public/files/Garden_Management_SQL_base.sql` (94 statements, no errors).
- Vercel functions `api/health.js`, `api/query.js`, `api/reset.js` (shared code in `api/_mysql.js`, driver `mysql2`) follow the same contract as `server/app.py`, so `/app` and Gardens/Markets/Workers switch to **Live MySQL** automatically. Functions run in Vercel region `hnd1` (Tokyo) next to the database.
- **Reads** (SELECT/WITH/SHOW/DESCRIBE/EXPLAIN) run as the read-only user `<prefix>.garden_ro` (SELECT + SHOW VIEW only). **Changes and Reset** need the team passcode (`SHARED_DB_PASSCODE`, asked once per browser tab) and run as the admin user.
- `/tables`: every table read with `SELECT *` every 5 s; new rows green, changed values pink, deleted rows crossed out. Use it next to `/app` in the demo.
- Workbench: host `gateway01.ap-northeast-1.prod.aws.tidbcloud.com`, port 4000, SSL = Require, user `<prefix>.garden_ro` (read-only) or the admin user. Running the `.sql` file there resets all data (it starts with DROP SCHEMA); only the admin user can run it.
- Credentials: Secrets card **garden-mysql** (`~/.config/opencode/secrets/garden-mysql.env`), Vercel env `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_RW_USER`, `MYSQL_RW_PASSWORD`, `MYSQL_RO_USER`, `MYSQL_RO_PASSWORD` (hidden). Changing them needs a redeploy.
- Don't press Reset during the demo while other pages are open: for a few seconds the tables don't exist and those pages show errors.
- The `.sql` file ends with an **Access control (DCL)** section (roles `garden_viewer`/`garden_editor`, example user `garden_demo`, GRANT/REVOKE). Reset (`api/reset.js`, `server/app.py`) stops before it; run it by hand as an admin if needed.
- TiDB global `tidb_enable_check_constraint = ON` (set 2026-12-08) so the CHECK constraints are enforced like MySQL 8.
- Corrected project document, fixed `.sql`/`.txt` and screenshots: `deliverables/` (not deployed).
- Fallback: if `api/health` fails the pages use the in-browser SQLite copy (and the old shared Save/Load/Undo). Add `?mode=browser` to force it.

## Shared database (Save button)
- `/app` has **Save to shared database / Load shared version / Undo last save**. Saving uploads the browser's SQLite copy; everyone who opens the site loads that version. Gardens/Markets/Workers show the same data (same browser copy). Saving is only in `/app`.
- Server: `api/shared-db.js` (Vercel Function) + private Vercel Blob store `garden-shared-db` (team CSCFinal). Keeps the last 20 versions for Undo. `GET /api/shared-db?info=1` shows status.
- Team passcode: Vercel env `SHARED_DB_PASSCODE` (hidden secret, production + preview). Source: `~/.config/opencode/secrets/garden-shared-db.env` (Secrets page card `garden-shared-db`). To change it, see the `garden-shared-db` skill, then redeploy.
- Limits: last save wins; SQLite, not MySQL. Local `server/app.py` mode doesn't use it.

## GitHub
- Code repo: https://github.com/finalcsc99-cmd/GardenDatabase (`main`). This folder is a git repo; push with the `github-garden` skill (token in `~/.config/opencode/secrets/github-garden.env`, entered on the Secrets page).
- The live site is NOT deployed from GitHub. Deploy with `vercel deploy --prod`. Pushes to the repo trigger the separate Vercel project `garden_database`.

## Log
- 2026-12-08 ~5 PM: SQL fixes (PR #5): DCL section, query 2 index-friendly, query 14 in .txt fixed, roster view one row per gardener, CHECK constraints (enforcement turned on in TiDB), removed leftover #drop lines; Reset skips DCL. Corrected project document in `deliverables/`. Live DB reloaded from the new file.
- 2026-12-08 ~1:45 PM: PR #4 merged and deployed to production; verified live (Live MySQL, passcode, /tables, Markets, reset).
- 2026-12-08: Live MySQL on TiDB Cloud Starter (PR #4, branch `live-mysql`): loaded the .sql file, read-only user, Vercel env vars, api/query|health|reset, passcode on changes, `/tables` live table view. Tested on preview 93bh4k5ns (reads, passcode cancel/wrong/right, edits in /app + Markets, /tables highlight, reset). Database reset to sample data afterwards.
- 2026-12-08 ~12:05 AM: Merged PR #3 and deployed to production. Verified Save/Load/Undo buttons, passcode prompt, wrong passcode rejected, no page errors. Shared copy holds the clean sample data.
- 2026-12-07: Deployed PR #2 (green theme + pink accents; Gardens/Markets/Workers on Vercel via in-browser SQLite) to production. Built the shared database (PR #3): Blob store `garden-shared-db` created, `SHARED_DB_PASSCODE` set in Vercel; tested on preview.
- 2026-12-07: Deployed merged PR #1 to production (https://csc436-gardendatabase.vercel.app, `/app` in browser mode). Verified main page, Query Console and `/app`.
- 2026-12-07: Merged PR #1 (Zack Mongeau + Matthew Tibbitts): Garden Manager app at `/app`, local Flask/MySQL server (`server/`), Gardens/Markets/Workers pages (`pages/`, local server only).
- 2026-12-06 ~11:25 PM: Pushed site code to GitHub (commit fa51ef8). Side effect: the 4 originally uploaded files at the repo root were moved into `public/` (`public/files/`, `public/assets/`) with identical content, not left in place.
- 2026-12-06 10:57 PM: Renamed "playground" to **Query Console** on the page. Logged in to the CLI, linked the project, deployed to csc436-gardendatabase.vercel.app, removed the broken domain and redirect, disabled Vercel Authentication. Verified public access and the console.
- 2026-12-06 10:36 PM: Elizabeth claimed the deployment. `.tmp.now` link confirmed live (HTTP 200). `csc436.gardendatabase.vercel.app` doesn't resolve properly (TLS error).
- 2026-12-06: `vercel login` device flow didn't work for the user, so deployed with `vercel deploy --temporary`. Live checks passed (all assets 200, playground OK).
- 2026-12-06: Added team (Elizabeth Willard, Matthew Tibbitts, Zack Mongeau) to hero + footer.
- 2026-12-06: Installed Vercel CLI. Built site (navy/pink), verified all 16 queries + 6 views in SQLite and tested the playground in headless Chromium (no errors).
