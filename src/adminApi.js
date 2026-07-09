const express = require('express');
const { MAX_APPOINTMENTS_PER_DAY, TIME_SLOTS } = require('./config');
const { normalizeSlot, formatDateLong } = require('./dateUtils');
const capacity = require('./capacity');
const store = require('./store');
const adminAuth = require('./adminAuth');
const { superAdminOnly } = require('./adminAuth');
const adminStore = require('./adminStore');
const { createAppointment } = require('./bookingService');

const router = express.Router();

// Every route below requires HTTP Basic Auth against a stored admin account
// (see src/adminAuth.js / src/adminStore.js).
router.use(adminAuth);

const VALID_STATUSES = ['booked', 'attended', 'no-show', 'cancelled'];

// GET /api/admin/me -> who am I, and what role do I have
router.get('/me', (req, res) => {
  res.json({ admin: req.admin });
});

// ---------- Notifications ----------
// A "notification" is a client-submitted appointment (i.e. someone booked
// through the public form, not staff using "Book for Client") that was
// created after this admin last checked. Each admin account tracks its own
// lastNotificationSeenAt, so it works correctly across devices/sessions.

// GET /api/admin/notifications -> new appointments since I last checked
router.get('/notifications', async (req, res) => {
  try {
    const account = await adminStore.findByIdRaw(req.admin.id);
    const since = (account && account.lastNotificationSeenAt) || (account && account.createdAt) || new Date(0).toISOString();

    const allRows = await store.getAllAppointments();
    const rows = allRows
      .filter((row) => row.bookedBy === 'client' && row.timestamp && row.timestamp > since && row.status !== 'cancelled')
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));

    res.json({ count: rows.length, appointments: rows, since });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/notifications/seen -> mark all caught up as of now
router.post('/notifications/seen', async (req, res) => {
  const updated = await adminStore.markNotificationsSeen(req.admin.id);
  res.json({ success: true, lastNotificationSeenAt: updated ? updated.lastNotificationSeenAt : null });
});

// ---------- Appointments ----------

// GET /api/admin/appointments?date=YYYY-MM-DD&q=search&status=booked
router.get('/appointments', async (req, res) => {
  try {
    let rows = await store.getAllAppointments();
    const { date, q, status } = req.query;

    if (date) {
      rows = rows.filter((row) => row.dateKey === date);
    }
    if (status) {
      rows = rows.filter((row) => (row.status || 'booked') === status);
    }
    if (q) {
      const needle = String(q).toLowerCase();
      rows = rows.filter((row) => {
        return (
          String(row.fullName || '').toLowerCase().includes(needle) ||
          String(row.email || '').toLowerCase().includes(needle) ||
          String(row.queueNumber || '').toLowerCase().includes(needle) ||
          String(row.verificationCode || '').toLowerCase().includes(needle)
        );
      });
    }

    rows = rows.slice().sort((a, b) => {
      if (a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? 1 : -1;
      return String(a.slot).localeCompare(String(b.slot));
    });

    res.json({ appointments: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/appointments  { ...same fields as the public booking form }
// Lets registrar staff create/set an appointment on behalf of a client
// (e.g. phone or walk-in requests), going through the exact same
// validation, capacity limits, queue numbering, PDF, and email as the
// public form.
router.post('/appointments', async (req, res) => {
  try {
    const formData = Object.assign({}, req.body || {}, { bookedBy: req.admin.username });
    const result = await createAppointment(formData);
    res.json(result);
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// GET /api/admin/capacity-summary?date=YYYY-MM-DD
router.get('/capacity-summary', async (req, res) => {
  try {
    const date = req.query.date;
    if (!date) return res.status(400).json({ error: 'date is required (YYYY-MM-DD)' });

    const dateRows = await store.getAppointmentsForDate(date);
    const usedDay = capacity.countForDay(dateRows);
    const dayFull = usedDay >= MAX_APPOINTMENTS_PER_DAY;
    // There's no per-hour cap anymore — this is just an informational count
    // of how many people are currently in each slot.
    const perSlot = TIME_SLOTS.map((rawSlot) => {
      const slot = normalizeSlot(rawSlot);
      return {
        slot,
        used: capacity.countForSlot(dateRows, slot)
      };
    });

    res.json({
      date,
      formattedDate: formatDateLong(date),
      usedDay,
      dayFull,
      limitDay: MAX_APPOINTMENTS_PER_DAY,
      slots: perSlot
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/appointments/:id  { status }
router.patch('/appointments/:id', async (req, res) => {
  const { status } = req.body || {};
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
  }
  const updated = await store.updateAppointmentById(req.params.id, { status });
  if (!updated) return res.status(404).json({ error: 'Appointment not found' });
  res.json({ success: true, appointment: updated });
});

// DELETE /api/admin/appointments/:id  (soft delete — moves the appointment
// to the archive instead of erasing it. Any admin can do this; only a
// super admin can see the Archive tab and restore or permanently purge it.)
router.delete('/appointments/:id', async (req, res) => {
  const archived = await store.archiveAppointmentById(req.params.id, req.admin.username);
  if (!archived) return res.status(404).json({ error: 'Appointment not found' });
  res.json({ success: true, archived });
});

// ---------- Archive (super admin only) ----------

// GET /api/admin/archive -> list archived (soft-deleted) appointments
router.get('/archive', superAdminOnly, async (req, res) => {
  try {
    const rows = await store.getAllArchived();
    rows.sort((a, b) => (a.archivedAt < b.archivedAt ? 1 : -1));
    res.json({ archived: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/archive/:id/restore -> move an archived appointment back to the live list
router.post('/archive/:id/restore', superAdminOnly, async (req, res) => {
  const restored = await store.restoreArchivedById(req.params.id);
  if (!restored) return res.status(404).json({ error: 'Archived appointment not found' });
  res.json({ success: true, appointment: restored });
});

// DELETE /api/admin/archive/:id -> permanently purge an archived appointment (no undo)
router.delete('/archive/:id', superAdminOnly, async (req, res) => {
  const deleted = await store.permanentlyDeleteArchivedById(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Archived appointment not found' });
  res.json({ success: true });
});

// GET /api/admin/export.csv?start=YYYY-MM-DD&end=YYYY-MM-DD
router.get('/export.csv', async (req, res) => {
  try {
    let rows = await store.getAllAppointments();
    const { start, end } = req.query;
    if (start) rows = rows.filter((row) => row.dateKey >= start);
    if (end) rows = rows.filter((row) => row.dateKey <= end);
    rows = rows.slice().sort((a, b) => (a.dateKey < b.dateKey ? -1 : a.dateKey > b.dateKey ? 1 : 0));

    const headers = [
      'Date',
      'Time Slot',
      'Name',
      'Email',
      'Department',
      'Major',
      'Client Category',
      'Requested Documents',
      'Queue Number',
      'Verification Code',
      'Status',
      'Booked By'
    ];
    const csvEscape = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
    const lines = [headers.map(csvEscape).join(',')];
    rows.forEach((row) => {
      lines.push(
        [
          row.dateKey,
          row.slot,
          row.fullName,
          row.email,
          row.department,
          row.major,
          row.clientCategory,
          row.requestedDocuments,
          row.queueNumber,
          row.verificationCode,
          row.status || 'booked',
          row.bookedBy || 'client'
        ]
          .map(csvEscape)
          .join(',')
      );
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="appointments.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Admin account management (super admin only) ----------

// GET /api/admin/accounts -> list all admin accounts
router.get('/accounts', superAdminOnly, async (req, res) => {
  try {
    res.json({ accounts: await adminStore.getAllAccounts() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/accounts  { username, password, role }
router.post('/accounts', superAdminOnly, async (req, res) => {
  try {
    const { username, password, role } = req.body || {};
    const account = await adminStore.createAccount({ username, password, role });
    res.json({ success: true, account });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// PATCH /api/admin/accounts/:id  { disabled?, role?, password? }
// Used to offboard (disable) or re-enable an account, change its role, or
// reset its password.
router.patch('/accounts/:id', async (req, res) => {
  try {
    const targetId = req.params.id;
    const isSelf = targetId === req.admin.id;
    const { disabled, role, password } = req.body || {};

    // Only a super admin can manage OTHER accounts. Any admin may change
    // their own password, but only a super admin can disable/re-enable or
    // change roles (including their own).
    const wantsPrivilegedChange = typeof disabled === 'boolean' || role !== undefined;
    if ((wantsPrivilegedChange || !isSelf) && req.admin.role !== 'superadmin') {
      return res.status(403).json({ error: 'Only a super admin can do this.' });
    }

    const target = await adminStore.findByIdRaw(targetId);
    if (!target) return res.status(404).json({ error: 'Account not found.' });

    if (disabled === true) {
      if (isSelf) {
        return res.status(400).json({ error: "You can't disable your own account." });
      }
      if (target.role === 'superadmin' && (await adminStore.countEnabledSuperadmins(targetId)) === 0) {
        return res.status(400).json({ error: 'Cannot disable the last remaining super admin.' });
      }
    }
    if (role === 'admin' && target.role === 'superadmin' && (await adminStore.countEnabledSuperadmins(targetId)) === 0) {
      return res.status(400).json({ error: 'Cannot demote the last remaining super admin.' });
    }

    const updated = await adminStore.updateAccount(targetId, { disabled, role, password });
    res.json({ success: true, account: updated });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
