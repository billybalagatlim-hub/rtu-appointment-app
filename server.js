require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const apiRouter = require('./src/api');
const adminApiRouter = require('./src/adminApi');
const adminStore = require('./src/adminStore');
const db = require('./src/db');
const { closeBrowser } = require('./src/pdfGatePass');
const { verifyTransporter } = require('./src/email');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use('/api/admin', adminApiRouter);
app.use('/api', apiRouter);
app.use(
  express.static(path.join(__dirname, 'public'), {
    // This app's HTML/CSS/JS change frequently during setup and support.
    // Disabling caching entirely means every update takes effect on the
    // very next page load, with no risk of a stale cached file causing
    // confusing "it looks like my fix didn't apply" symptoms.
    etag: false,
    lastModified: false,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  })
);

async function start() {
  // Connect to Postgres and make sure the tables exist BEFORE accepting any
  // traffic — if the database is unreachable or misconfigured, fail loudly
  // right away instead of listening and then failing on the first request.
  try {
    await db.ensureSchema();
    console.log('[db] Connected to Postgres and verified schema.');
  } catch (err) {
    console.error('[db] Could not connect to Postgres or set up tables:', err.message);
    console.error('[db] Check DATABASE_URL in .env — see .env.example for how to get one from Supabase.');
    process.exit(1);
  }

  app.listen(PORT, async () => {
    console.log(`RTU Registrar Appointment app running at http://localhost:${PORT}`);
    console.log(`Admin dashboard: http://localhost:${PORT}/admin.html`);

    const seedResult = await adminStore.seedInitialSuperAdminIfNeeded();
    if (seedResult.seeded) {
      console.log(`[admin] Created initial super admin account "${seedResult.username}" from .env.`);
    } else if (seedResult.missingEnv) {
      console.warn(
        '[admin] No admin accounts exist yet, and INITIAL_SUPERADMIN_USERNAME/INITIAL_SUPERADMIN_PASSWORD ' +
          'are not set in .env — the admin dashboard has no way to log in until one of these is fixed.'
      );
    }

    await verifyTransporter();
  });
}

start();

process.on('SIGINT', async () => {
  await closeBrowser();
  await db.pool.end();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  await closeBrowser();
  await db.pool.end();
  process.exit(0);
});
