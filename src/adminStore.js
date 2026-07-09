// Admin account storage, backed by Postgres (see src/db.js). Every
// exported function here is async now, since a database query always is.

const crypto = require('crypto');
const db = require('./db');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, hash] = storedHash.split(':');
  try {
    const hashBuffer = Buffer.from(hash, 'hex');
    const suppliedBuffer = crypto.scryptSync(String(password), salt, 64);
    return hashBuffer.length === suppliedBuffer.length && crypto.timingSafeEqual(hashBuffer, suppliedBuffer);
  } catch (e) {
    return false;
  }
}

// Maps a raw DB row (snake_case) into the camelCase shape the rest of the
// app expects, keeping the passwordHash (for internal use only, e.g.
// authenticate()). Use toSafeAccount() before this ever reaches a response.
function mapAccountRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    role: row.role,
    disabled: row.disabled,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    lastNotificationSeenAt:
      row.last_notification_seen_at instanceof Date
        ? row.last_notification_seen_at.toISOString()
        : row.last_notification_seen_at
  };
}

function toSafeAccount(account) {
  // Never send the password hash to the client.
  if (!account) return account;
  const { passwordHash, ...safe } = account;
  return safe;
}

async function getAllAccounts() {
  const res = await db.query('SELECT * FROM admins ORDER BY created_at ASC');
  return res.rows.map(mapAccountRow).map(toSafeAccount);
}

async function findByUsernameRaw(username) {
  const needle = String(username || '').trim().toLowerCase();
  const res = await db.query('SELECT * FROM admins WHERE lower(username) = $1', [needle]);
  return mapAccountRow(res.rows[0]);
}

async function findByIdRaw(id) {
  const res = await db.query('SELECT * FROM admins WHERE id = $1', [id]);
  return mapAccountRow(res.rows[0]);
}

// Authenticates a username/password pair. Returns the safe account object
// (no hash) on success, or null on failure (wrong password, unknown user,
// or disabled account).
async function authenticate(username, password) {
  const account = await findByUsernameRaw(username);
  if (!account) return null;
  if (account.disabled) return null;
  if (!verifyPassword(password, account.passwordHash)) return null;
  return toSafeAccount(account);
}

async function createAccount({ username, password, role }) {
  const cleanUsername = String(username || '').trim();
  if (!cleanUsername) throw new Error('Username is required.');
  if (!password || String(password).length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const cleanRole = role === 'superadmin' ? 'superadmin' : 'admin';

  const existing = await findByUsernameRaw(cleanUsername);
  if (existing) {
    throw new Error('That username is already taken.');
  }

  const id = crypto.randomUUID();
  const res = await db.query(
    `INSERT INTO admins (id, username, password_hash, role, disabled, created_at, last_notification_seen_at)
     VALUES ($1, $2, $3, $4, FALSE, now(), now())
     RETURNING *`,
    [id, cleanUsername, hashPassword(password), cleanRole]
  );
  return toSafeAccount(mapAccountRow(res.rows[0]));
}

async function updateAccount(id, updates) {
  const setClauses = [];
  const values = [];

  if (typeof updates.disabled === 'boolean') {
    values.push(updates.disabled);
    setClauses.push(`disabled = $${values.length}`);
  }
  if (updates.role === 'admin' || updates.role === 'superadmin') {
    values.push(updates.role);
    setClauses.push(`role = $${values.length}`);
  }
  if (updates.password) {
    if (String(updates.password).length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    values.push(hashPassword(updates.password));
    setClauses.push(`password_hash = $${values.length}`);
  }

  if (setClauses.length === 0) {
    return findByIdRaw(id).then(toSafeAccount);
  }

  values.push(id);
  const res = await db.query(
    `UPDATE admins SET ${setClauses.join(', ')} WHERE id = $${values.length} RETURNING *`,
    values
  );
  if (res.rows.length === 0) return null;
  return toSafeAccount(mapAccountRow(res.rows[0]));
}

async function countEnabledSuperadmins(excludingId) {
  const res = await db.query(
    `SELECT COUNT(*)::int AS count FROM admins
     WHERE role = 'superadmin' AND disabled = FALSE AND id != $1`,
    [excludingId || '00000000-0000-0000-0000-000000000000']
  );
  return res.rows[0].count;
}

// Records that this admin has caught up on notifications as of right now.
// Called when they open the notification panel.
async function markNotificationsSeen(id) {
  const res = await db.query(
    'UPDATE admins SET last_notification_seen_at = now() WHERE id = $1 RETURNING *',
    [id]
  );
  if (res.rows.length === 0) return null;
  return toSafeAccount(mapAccountRow(res.rows[0]));
}

// Seeds the very first superadmin account from .env, but only if no admin
// accounts exist yet at all. After that, the admins table is the source of
// truth and .env credentials are no longer consulted.
async function seedInitialSuperAdminIfNeeded() {
  const countRes = await db.query('SELECT COUNT(*)::int AS count FROM admins');
  if (countRes.rows[0].count > 0) return { seeded: false };

  const username = process.env.INITIAL_SUPERADMIN_USERNAME;
  const password = process.env.INITIAL_SUPERADMIN_PASSWORD;
  if (!username || !password) {
    return { seeded: false, missingEnv: true };
  }

  const id = crypto.randomUUID();
  await db.query(
    `INSERT INTO admins (id, username, password_hash, role, disabled, created_at, last_notification_seen_at)
     VALUES ($1, $2, $3, 'superadmin', FALSE, now(), now())`,
    [id, String(username).trim(), hashPassword(password)]
  );
  return { seeded: true, username: String(username).trim() };
}

module.exports = {
  getAllAccounts,
  findByIdRaw,
  authenticate,
  createAccount,
  updateAccount,
  countEnabledSuperadmins,
  markNotificationsSeen,
  seedInitialSuperAdminIfNeeded
};
