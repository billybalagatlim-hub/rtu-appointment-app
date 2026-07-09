// Postgres connection pool, shared by store.js and adminStore.js. Works
// with any standard Postgres provider (Supabase, Render Postgres, a local
// Postgres install, etc.) — just point DATABASE_URL at it.
//
// Get a free, non-expiring Postgres database from Supabase:
//   1. Sign up at https://supabase.com (no credit card needed)
//   2. Create a new project
//   3. Project Settings -> Database -> Connection string -> "URI" tab
//   4. Copy that into DATABASE_URL in your .env
//
// Note: Supabase's free tier pauses a project after 7 days with zero
// activity (it's a couple of clicks to unpause from their dashboard, and
// no data is lost — it just won't be reachable until you do).

const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.error(
    '[db] DATABASE_URL is not set in .env. This app now requires a Postgres database — ' +
      'see the comments in .env.example for how to get a free one from Supabase.'
  );
  process.exit(1);
}

// Local Postgres (e.g. during development) usually has no TLS listener at
// all, so SSL must be off. Hosted providers (Supabase, Render Postgres,
// etc.) require SSL. Set PGSSL=false in .env to force it off (e.g. for a
// local database); it defaults to on.
const useSsl = String(process.env.PGSSL || 'true') === 'true';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : false
});

pool.on('error', (err) => {
  // A background/idle client hitting an error shouldn't crash the whole
  // process — log it and let the pool recycle the connection.
  console.error('[db] Unexpected error on idle Postgres client:', err.message);
});

function query(text, params) {
  return pool.query(text, params);
}

// Runs one callback inside a single transaction (BEGIN/COMMIT/ROLLBACK) on
// a dedicated client, with an advisory lock held for its duration. This is
// how store.js gets the same "only one write at a time" guarantee that the
// old in-process JS mutex gave it — except this version also works
// correctly across multiple server instances, since the lock lives in
// Postgres itself instead of in one process's memory.
async function withTransactionLock(lockKey, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [lockKey]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Arbitrary fixed integer used as the advisory lock key for appointment
// writes. Any distinct number works — it just needs to be consistent.
const APPOINTMENTS_LOCK_KEY = 421001;

async function ensureSchema() {
  await query(`
    CREATE TABLE IF NOT EXISTS admins (
      id UUID PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      disabled BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_notification_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS appointments (
      id UUID PRIMARY KEY,
      "timestamp" TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_key TEXT NOT NULL,
      slot TEXT NOT NULL,
      full_name TEXT,
      email TEXT,
      department TEXT,
      major TEXT,
      client_category TEXT,
      requested_documents TEXT,
      status TEXT NOT NULL DEFAULT 'booked',
      queue_number TEXT,
      verification_code TEXT,
      booked_by TEXT
    );
  `);
  await query('CREATE INDEX IF NOT EXISTS idx_appointments_date_key ON appointments (date_key);');
  await query('CREATE INDEX IF NOT EXISTS idx_appointments_email ON appointments (email);');

  await query(`
    CREATE TABLE IF NOT EXISTS archived_appointments (
      id UUID PRIMARY KEY,
      "timestamp" TIMESTAMPTZ,
      date_key TEXT,
      slot TEXT,
      full_name TEXT,
      email TEXT,
      department TEXT,
      major TEXT,
      client_category TEXT,
      requested_documents TEXT,
      status TEXT,
      queue_number TEXT,
      verification_code TEXT,
      booked_by TEXT,
      archived_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      archived_by TEXT
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS counters (
      key TEXT PRIMARY KEY,
      value INTEGER NOT NULL DEFAULT 0
    );
  `);
}

module.exports = { query, withTransactionLock, APPOINTMENTS_LOCK_KEY, ensureSchema, pool };
