const express = require('express');
const {
  DOCUMENT_MINUTES,
  DOCUMENT_CATEGORY,
  TIME_SLOTS,
  MAX_APPOINTMENTS_PER_DAY,
  COURSE_OPTIONS
} = require('./config');
const capacity = require('./capacity');
const { createAppointment } = require('./bookingService');

const router = express.Router();

// GET /api/config -> static config the frontend needs to render the form
router.get('/config', (req, res) => {
  res.json({
    documentMinutes: DOCUMENT_MINUTES,
    documentCategory: DOCUMENT_CATEGORY,
    timeSlots: TIME_SLOTS,
    maxAppointmentsPerDay: MAX_APPOINTMENTS_PER_DAY,
    courseOptions: COURSE_OPTIONS
  });
});

// GET /api/availability?year=2026&month=7
// (availability is a flat per-slot/per-day count, independent of which
// documents are selected)
router.get('/availability', async (req, res) => {
  try {
    const year = Number(req.query.year);
    const month = Number(req.query.month);
    if (!year || !month) {
      return res.status(400).json({ error: 'year and month are required' });
    }
    const result = await capacity.getAvailability(year, month);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/check-capacity  { appointmentDate, appointmentSlot }
router.post('/check-capacity', async (req, res) => {
  try {
    const result = await capacity.checkSelectedAppointmentCapacity(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({ canBook: false, message: err.message });
  }
});

// POST /api/submit  { ...formData }
router.post('/submit', async (req, res) => {
  try {
    const result = await createAppointment(req.body || {});
    res.json(result);
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

module.exports = router;
