# RTU Registrar Appointment System (Standalone)

A fully standalone rebuild of the original Google Apps Script appointment
booking app. No Google Sheets, Gmail, or Drive dependency — everything runs
on plain Node.js. Includes a public booking form and a password-protected
admin dashboard.

## 1. Install

```bash
npm install
```

The first `npm install` will also download a bundled Chromium for Puppeteer
(a few hundred MB) — that's what renders the PDF gate pass. This only
happens once. (If this download fails on a restrictive network, see
"Puppeteer download fails" below.)

## 2. Configure email + the first admin account

```bash
cp .env.example .env
```

Edit `.env`:
- **Database:** set `DATABASE_URL` to a Postgres connection string. A free,
  non-expiring option is Supabase (supabase.com) — see the comments in
  `.env.example` for exact steps. The app creates its own tables
  automatically on first startup.
- **Email (SMTP):** for Gmail, turn on 2-Step Verification, then create an
  **App Password** (myaccount.google.com/apppasswords) and use that as
  `SMTP_PASS` — regular Gmail passwords won't work. Any other provider
  (Outlook, Zoho, SendGrid, your school's mail server) works too.
- **First admin account:** set `INITIAL_SUPERADMIN_USERNAME` and
  `INITIAL_SUPERADMIN_PASSWORD`. These are used **only once** — the first
  time the server starts with no admin accounts yet, it creates a super
  admin account from these two values and saves it to the database. After
  that first run, `.env` is no longer consulted for login — manage all
  admin accounts from the dashboard itself.

The server checks your database connection and SMTP settings automatically
on startup and prints a clear success/failure message to the terminal.

## 3. Logo

The RTU seal is already included at `public/images/rtu-logo.png` (used on
both the public form and the admin login/dashboard) and
`public/images/left-logo.png` (used on the printed gate pass). Replace
either file with a different image if needed, keeping the same filename.
`public/images/right-logo.png` is still a placeholder for your unit's own
seal — replace it if you have one.

## 4. Run it

```bash
npm start
```

- Public booking form: `http://localhost:3000`
- Admin dashboard: `http://localhost:3000/admin.html`

For development with auto-restart on file changes: `npm run dev`

## 5. Deploying

Runs anywhere Node runs: a VPS, Render, Railway, Fly.io, an on-campus
server, etc.

```bash
git clone <your-repo>   # or copy the folder over
cd rtu-appointment-app
npm install
cp .env.example .env    # then edit .env
npm start                # or use pm2 / systemd to keep it running
```

Put it behind a reverse proxy (Nginx/Caddy) with HTTPS for production —
this matters especially for `/admin.html`, since login credentials are sent
on every request and should be protected by HTTPS.

## Scheduling capacity

Flat, document-independent limit:
- **100 people maximum per day**

There is no separate per-hour/per-slot cap — people can book into the same
one-hour slot without limit, as long as the day overall hasn't hit 100.
This lives in `src/config.js` as `MAX_APPOINTMENTS_PER_DAY`. Cancelling an
appointment (via the admin dashboard) immediately frees up a day slot for
someone else.

Other rules kept from the original: 2026 holiday blackout dates + weekends
blocked automatically, one appointment per email address per day, and the
queue number (`N3-001`) / verification code formats are unchanged.

## Admin dashboard (`/admin.html`)

The dashboard is organized into tabs: **Appointments**, **Book for
Client**, and (for super admins only) **Admin Accounts**. Password fields
throughout the app have a "Show/Hide" toggle so you can double-check what
you typed.

There are two roles:

- **Admin** — day-to-day registrar staff account. Can view/search
  appointments, see capacity, book appointments on behalf of clients,
  change appointment status, delete appointment records, and export CSV.
- **Super Admin** — everything an Admin can do, *plus* an "Admin Accounts"
  section for creating new admin accounts and offboarding (disabling) or
  re-enabling existing ones.

Log in with any admin account (the first one comes from
`INITIAL_SUPERADMIN_USERNAME`/`PASSWORD` in `.env`, see above). From
the dashboard, a super admin can:

- **Create new admin accounts** (as Admin or Super Admin), each with their
  own username/password
- **Offboard (disable) an account** — an instant way to revoke someone's
  access without deleting their history; the account can be re-enabled
  later if needed
- View every admin account's role and active/disabled status

A few safety rules are built in: nobody can disable their own account
(to avoid accidentally locking yourself out), and the system won't let you
disable or demote the very last remaining super admin — there must always
be at least one.

Beyond accounts, any admin can also:
- **Book an appointment on behalf of a client** — for phone-in or walk-in
  requests. Goes through the exact same validation, capacity limits, queue
  numbering, PDF, and confirmation email as the public form.
- View appointments for a specific date (defaults to today), or search
  across all dates by name, email, queue number, or verification code
- See a live capacity summary (how full each time slot and the whole day
  are)
- Change an appointment's status: **Booked → Attended / No-show /
  Cancelled**. Cancelling immediately frees that slot back up.
- Permanently delete an appointment record
- **Export appointments to CSV** (respects the current date filter)

Admin login uses HTTP Basic Auth; the session is kept in the browser tab's
`sessionStorage` until you log out or close the tab.

## Troubleshooting email

If confirmation emails aren't arriving:
1. Check the terminal running `npm start` — it prints `[email] SMTP
   connection verified` on success, or the exact error on failure, right at
   startup (within ~10 seconds; the check now fails fast instead of hanging).
2. Common causes: a regular Gmail password instead of an App Password, a
   typo in `.env`, or your network blocking outbound SMTP ports entirely
   (common on corporate/work networks). If you see a timeout error, try:
   - A different network (mobile hotspot, home wifi) to confirm it's a
     network block
   - Switching `SMTP_PORT` between `587` (`SMTP_SECURE=false`) and `465`
     (`SMTP_SECURE=true`) — some networks block one but not the other
   - If SMTP is blocked everywhere you test, consider switching to an email
     API that sends over HTTPS instead (e.g. Resend, SendGrid) — ask and
     this can be wired in as an alternative to SMTP.

## Puppeteer / gate pass PDF issues

The app now **auto-detects** a system-installed Chrome, Chromium, or Edge
in common locations on macOS, Windows, and Linux — you usually don't need
to set `PUPPETEER_EXECUTABLE_PATH` manually anymore. It only falls back to
that env var (if set) or Puppeteer's own bundled Chromium.

If PDF generation still fails, the error message will now tell you exactly
what was tried. Typical fix if nothing is found automatically:
```bash
rm -rf node_modules package-lock.json
PUPPETEER_SKIP_DOWNLOAD=true npm install
```
Then add to `.env` (macOS path shown; adjust for your OS):
```
PUPPETEER_EXECUTABLE_PATH=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome
```

## Data storage

Appointment data, admin accounts, and queue-number counters all live in
Postgres now (see `src/db.js`, `src/store.js`, `src/adminStore.js`). The
app creates its tables automatically on first startup — no manual schema
setup needed. Point `DATABASE_URL` at any standard Postgres instance
(Supabase's free tier, Render Postgres, a self-hosted instance, etc.).

## Notes on scaling

Writes that need to stay consistent (booking the last open slot, creating
an admin account, etc.) run inside a Postgres transaction holding an
advisory lock, so this is safe to run as multiple server instances behind
a load balancer — the lock lives in the database, not in one process's
memory.
