// Appointment storage, backed by Postgres (see src/db.js). Every exported
// function here is async now, since a database query always is — this
// replaced the old synchronous JSON-file reads/writes.

const crypto = require('crypto');
const db = require('./db');

// --- Row <-> JS object mapping -------------------------------------------
// The DB uses snake_case columns; the rest of the app (bookingService,
// capacity, adminApi, the frontend) expects the same camelCase shape the
// old appointments.json rows had. Mapping here keeps that contract so no
// other file needs to know storage moved to Postgres.

function mapAppointmentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    timestamp: row.timestamp instanceof Date ? row.timestamp.toISOString() : row.timestamp,
    dateKey: row.date_key,
    slot: row.slot,
    fullName: row.full_name,
    email: row.email,
    department: row.department,
    major: row.major,
    clientCategory: row.client_category,
    requestedDocuments: row.requested_documents,
    status: row.status,
    queueNumber: row.queue_number,
    verificationCode: row.verification_code,
    bookedBy: row.booked_by
  };
}

function mapArchivedRow(row) {
  if (!row) return null;
  return Object.assign(mapAppointmentRow(row), {
    archivedAt: row.archived_at instanceof Date ? row.archived_at.toISOString() : row.archived_at,
    archivedBy: row.archived_by
  });
}

async function getAllAppointments() {
  const res = await db.query('SELECT * FROM appointments ORDER BY "timestamp" ASC');
  return res.rows.map(mapAppointmentRow);
}

async function getAppointmentsForDate(dateKey) {
  const res = await db.query('SELECT * FROM appointments WHERE date_key = $1 ORDER BY "timestamp" ASC', [dateKey]);
  return res.rows.map(mapAppointmentRow);
}

async function getAppointmentsForRange(startDate, endDate) {
  const { toDateKey, stripTime } = require('./dateUtils');
  const startKey = toDateKey(stripTime(startDate));
  const endKey = toDateKey(stripTime(endDate));
  const res = await db.query(
    'SELECT * FROM appointments WHERE date_key >= $1 AND date_key <= $2 ORDER BY "timestamp" ASC',
    [startKey, endKey]
  );
  return res.rows.map(mapAppointmentRow);
}

async function hasExistingAppointmentByEmail(emailAddress, dateKey) {
  const email = String(emailAddress || '').toLowerCase().trim();
  const date = String(dateKey || '').trim();
  const res = await db.query(
    `SELECT 1 FROM appointments
     WHERE lower(email) = $1 AND date_key = $2 AND status != 'cancelled'
     LIMIT 1`,
    [email, date]
  );
  return res.rows.length > 0;
}

// Adds a new appointment record atomically. The `buildRecord` callback
// receives the current appointments array (so it can re-validate capacity
// against it) and must return the new record to push. Throwing inside
// `buildRecord` aborts the write. Everything happens inside one Postgres
// transaction, holding an advisory lock for its duration, so two
// simultaneous submissions for the last remaining slot can't both win —
// same guarantee the old in-process mutex gave, but now safe across
// multiple server instances too.
async function addAppointmentAtomic(buildRecord) {
  return db.withTransactionLock(db.APPOINTMENTS_LOCK_KEY, async (client) => {
    const existingRes = await client.query('SELECT * FROM appointments ORDER BY "timestamp" ASC');
    const existingAppointments = existingRes.rows.map(mapAppointmentRow);
    const record = buildRecord(existingAppointments); // may throw — aborts the transaction

    await client.query(
      `INSERT INTO appointments
        (id, "timestamp", date_key, slot, full_name, email, department, major,
         client_category, requested_documents, status, queue_number, verification_code, booked_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        record.id,
        record.timestamp,
        record.dateKey,
        record.slot,
        record.fullName,
        record.email,
        record.department,
        record.major,
        record.clientCategory,
        record.requestedDocuments,
        record.status,
        record.queueNumber,
        record.verificationCode,
        record.bookedBy
      ]
    );
    return record;
  });
}

const APPOINTMENT_COLUMN_MAP = {
  dateKey: 'date_key',
  slot: 'slot',
  fullName: 'full_name',
  email: 'email',
  department: 'department',
  major: 'major',
  clientCategory: 'client_category',
  requestedDocuments: 'requested_documents',
  status: 'status',
  queueNumber: 'queue_number',
  verificationCode: 'verification_code',
  bookedBy: 'booked_by'
};

async function updateAppointmentById(id, updates) {
  const setClauses = [];
  const values = [];
  Object.keys(updates || {}).forEach((key) => {
    const column = APPOINTMENT_COLUMN_MAP[key];
    if (!column) return;
    values.push(updates[key]);
    setClauses.push(`${column} = $${values.length}`);
  });
  if (setClauses.length === 0) {
    const res = await db.query('SELECT * FROM appointments WHERE id = $1', [id]);
    return mapAppointmentRow(res.rows[0]);
  }
  values.push(id);
  const res = await db.query(
    `UPDATE appointments SET ${setClauses.join(', ')} WHERE id = $${values.length} RETURNING *`,
    values
  );
  return mapAppointmentRow(res.rows[0]);
}

// Soft-delete: moves an appointment out of the live appointments table and
// into the archive table, tagged with who removed it and when. Nothing is
// ever permanently lost this way — a super admin can restore it later from
// the Archive tab, or purge it forever with permanentlyDeleteArchivedById.
async function archiveAppointmentById(id, archivedBy) {
  return db.withTransactionLock(db.APPOINTMENTS_LOCK_KEY, async (client) => {
    const res = await client.query('SELECT * FROM appointments WHERE id = $1', [id]);
    const row = res.rows[0];
    if (!row) return null;

    await client.query('DELETE FROM appointments WHERE id = $1', [id]);
    const insertRes = await client.query(
      `INSERT INTO archived_appointments
        (id, "timestamp", date_key, slot, full_name, email, department, major,
         client_category, requested_documents, status, queue_number, verification_code, booked_by,
         archived_at, archived_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, now(), $15)
       RETURNING *`,
      [
        row.id,
        row.timestamp,
        row.date_key,
        row.slot,
        row.full_name,
        row.email,
        row.department,
        row.major,
        row.client_category,
        row.requested_documents,
        row.status,
        row.queue_number,
        row.verification_code,
        row.booked_by,
        archivedBy || 'unknown'
      ]
    );
    return mapArchivedRow(insertRes.rows[0]);
  });
}

async function getAllArchived() {
  const res = await db.query('SELECT * FROM archived_appointments ORDER BY archived_at DESC');
  return res.rows.map(mapArchivedRow);
}

// Moves an archived appointment back into the live appointments table,
// stripping the archive-only metadata fields.
async function restoreArchivedById(id) {
  return db.withTransactionLock(db.APPOINTMENTS_LOCK_KEY, async (client) => {
    const res = await client.query('SELECT * FROM archived_appointments WHERE id = $1', [id]);
    const row = res.rows[0];
    if (!row) return null;

    await client.query('DELETE FROM archived_appointments WHERE id = $1', [id]);
    const insertRes = await client.query(
      `INSERT INTO appointments
        (id, "timestamp", date_key, slot, full_name, email, department, major,
         client_category, requested_documents, status, queue_number, verification_code, booked_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        row.id,
        row.timestamp,
        row.date_key,
        row.slot,
        row.full_name,
        row.email,
        row.department,
        row.major,
        row.client_category,
        row.requested_documents,
        row.status,
        row.queue_number,
        row.verification_code,
        row.booked_by
      ]
    );
    return mapAppointmentRow(insertRes.rows[0]);
  });
}

// Permanently removes an archived appointment. There's no undo past this
// point, unlike the regular delete button (which only archives).
async function permanentlyDeleteArchivedById(id) {
  const res = await db.query('DELETE FROM archived_appointments WHERE id = $1', [id]);
  return res.rowCount > 0;
}

async function incrementCounter(key) {
  const res = await db.query(
    `INSERT INTO counters (key, value) VALUES ($1, 1)
     ON CONFLICT (key) DO UPDATE SET value = counters.value + 1
     RETURNING value`,
    [key]
  );
  return res.rows[0].value;
}

function generateId() {
  return crypto.randomUUID();
}

module.exports = {
  getAllAppointments,
  getAppointmentsForDate,
  getAppointmentsForRange,
  hasExistingAppointmentByEmail,
  addAppointmentAtomic,
  updateAppointmentById,
  archiveAppointmentById,
  getAllArchived,
  restoreArchivedById,
  permanentlyDeleteArchivedById,
  incrementCounter,
  generateId
};
