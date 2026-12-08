# ICEBACK DEVICE CARE

Diagnostics, AutoFix repair bundles, flash &amp; recovery guidance, IMEI verification, technician repairs,
licensing, and a complete file / device transfer centre for Android, iPhone, Windows and MacBook.

No email and no password: **the license key is the account.**

---

## Quick start

```bash
npm install
npm run dev          # Express + Vite dev middleware on http://localhost:3000
```

Production build:

```bash
npm run build        # vite build -> dist/
npm start            # NODE_ENV=production node server/index.js (serves dist + /api)
```

Requirements: Node.js **22.5+** (the app uses the built-in `node:sqlite` module). No external database
service is needed — SQLite lives in `data/iceback.db` (gitignored).

### First run

On the first boot the app mints a workshop administrator key and writes it to
`data/bootstrap-admin-key.txt` (mode `0600`, never committed, never logged). Open `/activate` and enter
that key to reach the admin dashboard.

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | no (default `3000`) | HTTP port. |
| `ICEBACK_DB_PATH` | no | SQLite file path. Defaults to `data/iceback.db` (`/tmp/iceback.db` on Vercel). |
| `ICEBACK_STORAGE_DIR` | no | Private upload storage. Defaults to `data/storage`. |
| `ICEBACK_MAX_UPLOAD_BYTES` | no (default 25 MB) | Hard ceiling for uploads. Admins can lower it in the admin centre. |
| `ICEBACK_AV_ENDPOINT` | **external** | Antivirus scanning endpoint. Without it, uploads get static checks only (see below). |
| `STRIPE_SECRET_KEY` | **external** | Card payments. Card requests are recorded as *pending* until verified. |
| `ICEBACK_IMEI_PROVIDER_URL` / `ICEBACK_IMEI_PROVIDER_KEY` | **external** | TAC / blacklist lookup. Without it the IMEI checker validates structure and check digit only. |

Nothing secret is stored in the repository. Uploaded files are stored outside `dist/` and are only served
through authenticated routes or short-lived (10 minute) tokens.

---

## What is built

### Core (existing)
- **AutoFix engine** — 19 diagnostic trees across Android, iPhone, Windows and MacBook, ranked causes,
  follow-up questions that re-weight them, real per-platform commands, downloadable `.zip` fix bundles.
- **Centres** — Android / iPhone / Windows / MacBook problem catalogues, software update planner.
- **Flash &amp; recovery** — official firmware paths, recovery plan, downloadable bundle.
- **IMEI checker** — structure + Luhn check digit, TAC split, honest provider status.
- **Device security** — register own devices, consent-based check-in only.
- **Repair marketplace** — request, quote, accept, progress, technician approval.
- **Licensing** — trial / monthly / yearly / one-time / admin keys, activation limits, expiry, suspension,
  revocation, deactivation (frees a slot).
- **Billing** — EcoCash / OneMoney / Stripe / bank / cash requests, verified by an admin before a key is issued.
- **Support** — tickets with threads and notifications.

### File &amp; Device Transfer Centre (new)
1. **File manager** (`/files`) — upload, download, import/export, rename, folders, delete, search, previews,
   size + type + SHA-256, upload/download history, storage usage.
2. **Device transfers** (`/transfers`) — Android USB / wireless / ADB, iPhone (Finder / Apple Devices),
   macOS and Windows paths. **Every transfer requires explicit customer consent**, records a failure reason,
   and never claims a device write happened: the customer reports the real outcome.
3. **Firmware library** (`/library`) — manufacturer, model, version, region, OS, size, compatibility,
   official source, signature status, approval state. Incompatible packages are **refused (409)** by a
   server-side compatibility gate. No firmware is hosted or auto-installed.
4. **Driver centre** (`/library`) — USB, network, Wi-Fi, Bluetooth, audio, graphics and device-connection
   drivers with OS support and verified official sources.
5. **Phone not working centre** (`/emergency`) — 14 emergency problems, diagnostic log upload (SHA-256),
   ranked diagnosis, repair options (self / technician / recovery).
6. **Network fix centre** (`/network-fix`) — SIM, signal, mobile data, APN, Wi-Fi, carrier compatibility
   guides with a diagnostic report. Configuration changes are only made by the customer, after consent.
7. **Backup &amp; restore** (`/backup`) — scopes, what can and cannot be restored, checksum verification,
   restore planning.
8. **File security centre** (`/security`) — type verification, size limits, executable detection, ZIP
   inspection without extraction, SHA-256, warnings, private storage, access log.
9. **App centre** (`/library`) — Android / Windows / macOS software with executable labels and official sources.
10. **Recovery bundles** (`/bundles`) — one ZIP with report, compatibility, error logs, official docs,
    approved scripts, driver references and installation instructions.

### Screen PIN recovery (`/pin-recovery`)
- Manufacturer + model + lock type, then a supported path: change PIN on an unlocked device, official
  forgotten-PIN recovery, technician assistance, or organisation-managed remote management.
- Every report states the data-loss risk. ICEBACK **never** claims an IMEI can reveal or replace a PIN and
  never bypasses FRP, Activation Lock or account ownership.

### Admin (`/admin`)
Keys, payments, technicians, audit trail, plus the transfer centre admin: file library, firmware approval,
drivers, software, upload limits, security alerts, transfer statistics, recovery bundles, PIN requests.

---

## Security model

- **No credential collection.** The app never asks for Google, Apple or email passwords, and cannot read them.
- **Ownership checks** on every user-scoped route (`user_id` from the session, never from the request body).
- **Admin-only** routes are protected by `requireAdmin`; customer access returns `403`.
- **Uploads**: approved extensions only, real signature sniffing (a renamed `.exe` is refused), size limit,
  traversal/hidden-name checks, ZIP central-directory inspection, SHA-256 on every file. Uploaded files are
  **never executed**.
- **Private storage**: files live outside the served bundle; downloads require a session or a 10-minute token
  bound to the owner.
- **Sessions**: `HttpOnly`, `SameSite=Lax` cookie, 30-day expiry, server-side session table.
- **Honest limits**: no FRP bypass, no screen-lock cracking, no credential extraction, no fake transfer or
  install results.

### External integrations that still need credentials
| Integration | Status without credentials |
| --- | --- |
| Antivirus scanning (`ICEBACK_AV_ENDPOINT`) | Static checks only; the UI and API say so. |
| Stripe card payments (`STRIPE_SECRET_KEY`) | Requests are recorded and verified manually by an admin. |
| IMEI TAC / blacklist provider | Structure + check digit only, provider checks marked unavailable. |

---

## Vercel

`vercel.json` + `api/index.js` deploy the Express API as a function and the Vite build as static output.
**Important:** Vercel's filesystem is ephemeral, so the SQLite database in `/tmp` and the upload folder do not
persist between deployments or cold starts. For production use a persistent database and object storage
(for example Turso/libSQL, Postgres + S3-compatible storage) and point `ICEBACK_DB_PATH` /
`ICEBACK_STORAGE_DIR` at them. The preview environment in this workspace runs on a persistent volume, so the
full flow works there.

---

## Tests

Two end-to-end API suites live outside the repository (`/tmp/test-api.mjs`, `/tmp/test-modules.mjs`) and run
against a live server:

```bash
npm run dev            # or npm start after a build
node /tmp/test-api.mjs
node /tmp/test-modules.mjs
```

They exercise every route, the 19 diagnostic trees across four platforms, licensing/expiry, devices, IMEI,
repairs + technician approval, payments, bundles, files, transfers, firmware compatibility, emergency,
network, backup/restore, PIN recovery and admin permissions, then clean up the records they created.
