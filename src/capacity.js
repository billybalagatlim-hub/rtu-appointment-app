const { DOCUMENT_MINUTES, TIME_SLOTS, MAX_APPOINTMENTS_PER_DAY } = require('./config');
const { normalizeSlot, isBlockedDate, toDateKey, parseDateKey, normalizeDateValue } = require('./dateUtils');
const store = require('./store');

function normalizeRequestedDocuments(requestedDocuments) {
  if (!Array.isArray(requestedDocuments)) return [];
  return requestedDocuments.map((item) => String(item || '').trim()).filter((item) => item);
}

function validateRequestedDocuments(requestedDocuments) {
  const docs = normalizeRequestedDocuments(requestedDocuments);
  if (docs.length === 0) {
    throw new Error('Please select at least one requested document.');
  }
  docs.forEach((type) => {
    if (!(type in DOCUMENT_MINUTES)) {
      throw new Error(`Invalid document type: ${type}`);
    }
  });
  return docs;
}

function getRequestedDocumentsText(requestedDocuments) {
  const docs = validateRequestedDocuments(requestedDocuments);
  return docs.join(', ');
}

// Only "active" (non-cancelled) rows count against capacity, so an
// admin cancellation frees the slot back up for someone else.
function activeRows(rows) {
  return rows.filter((row) => row.status !== 'cancelled');
}

function countForDay(dateRows) {
  return activeRows(dateRows).length;
}

function countForSlot(dateRows, slot) {
  return activeRows(dateRows).filter((row) => row.slot === slot).length;
}

// Checks whether one more booking (always 1 person, regardless of how many
// documents they request) can be added to this date. There is no per-hour
// slot cap anymore — only the overall daily limit applies.
function checkSlotAvailability(dateRows, slot) {
  const usedDay = countForDay(dateRows);
  if (usedDay >= MAX_APPOINTMENTS_PER_DAY) return { canBook: false, reason: 'day' };
  return { canBook: true };
}

async function doCapacityCheck(dateKey, slot) {
  const dateRows = await store.getAppointmentsForDate(dateKey);
  const usedDay = countForDay(dateRows);

  if (usedDay >= MAX_APPOINTMENTS_PER_DAY) {
    return {
      canBook: false,
      message: `This date is fully booked (${usedDay}/${MAX_APPOINTMENTS_PER_DAY} appointments). Please choose another date.`
    };
  }
  return { canBook: true, message: '' };
}

// Same check as doCapacityCheck, but against an in-memory rows array
// (used inside the write-lock at submit time to avoid race conditions).
function doCapacityCheckAgainstRows(dateRows, slot) {
  const usedDay = countForDay(dateRows);

  if (usedDay >= MAX_APPOINTMENTS_PER_DAY) {
    return {
      canBook: false,
      message: `This date is fully booked (${usedDay}/${MAX_APPOINTMENTS_PER_DAY} appointments). Please choose another date.`
    };
  }
  return { canBook: true, message: '' };
}

async function checkSelectedAppointmentCapacity(formData) {
  const appointmentDate = normalizeDateValue(formData.appointmentDate);
  const appointmentSlot = normalizeSlot(formData.appointmentSlot);

  if (!appointmentDate) {
    return { canBook: false, message: 'Please select an appointment date.' };
  }
  if (!appointmentSlot) {
    return { canBook: false, message: 'Please select an appointment time slot.' };
  }
  const appointmentDateObj = parseDateKey(appointmentDate);
  if (isBlockedDate(appointmentDateObj)) {
    return { canBook: false, message: 'The selected date is blocked.' };
  }
  return doCapacityCheck(appointmentDate, appointmentSlot);
}

// Availability no longer depends on which documents were selected - the
// limit is a flat count of people per slot/day.
async function getAvailability(year, month) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  const appointments = await store.getAppointmentsForRange(start, end);
  const availability = {};
  const daysInMonth = end.getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(year, month - 1, day);
    const dateKey = toDateKey(dateObj);
    const blocked = isBlockedDate(dateObj);
    const dateRows = appointments.filter((row) => row.dateKey === dateKey);
    const slotMap = {};

    TIME_SLOTS.forEach((rawSlot) => {
      const slot = normalizeSlot(rawSlot);
      let canBook = false;
      if (!blocked) {
        canBook = checkSlotAvailability(dateRows, slot).canBook;
      }
      slotMap[slot] = { isAvailable: canBook };
    });

    const anySlotAvailable = Object.values(slotMap).some((item) => item.isAvailable);
    availability[dateKey] = {
      isBlocked: blocked || !anySlotAvailable,
      isAvailable: !blocked && anySlotAvailable,
      slots: slotMap
    };
  }

  return { year, month, availability };
}

module.exports = {
  normalizeRequestedDocuments,
  validateRequestedDocuments,
  getRequestedDocumentsText,
  countForDay,
  countForSlot,
  checkSlotAvailability,
  doCapacityCheck,
  doCapacityCheckAgainstRows,
  checkSelectedAppointmentCapacity,
  getAvailability
};
