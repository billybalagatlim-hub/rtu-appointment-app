const { DEPARTMENT_CODES, MAJOR_CODES, TIME_SLOT_NUMBERS } = require('./config');
const { normalizeSlot } = require('./dateUtils');
const store = require('./store');

function getQueueCategoryPrefix(clientCategory) {
  const category = String(clientCategory || '').trim();
  if (
    category === 'Person with Disability (PWD)' ||
    category === 'Senior Citizen' ||
    category === 'Pregnant'
  ) {
    return 'P';
  }
  return 'N';
}

function getTimeSlotNumber(slot) {
  const normalizedSlot = normalizeSlot(slot);
  return TIME_SLOT_NUMBERS[normalizedSlot] || 0;
}

function getDepartmentCode(department) {
  return DEPARTMENT_CODES[String(department || '').trim()] || 0;
}

function getMajorCode(department, major) {
  const dept = String(department || '').trim();
  const course = String(major || '').trim();
  return (MAJOR_CODES[dept] && MAJOR_CODES[dept][course]) || 0;
}

// Generates a queue number like "N3-001". The running counter is stored
// per (category-prefix + slot-number + date + slot) key, replacing
// Apps Script's PropertiesService counter.
async function generateQueueNumber(clientCategory, appointmentDate, appointmentSlot) {
  const dateKey = String(appointmentDate || '').replaceAll('-', '');
  const slotKey = String(appointmentSlot || '')
    .replace(/\s+/g, '')
    .replace(/[^A-Za-z0-9]/g, '');
  const prefix = getQueueCategoryPrefix(clientCategory);
  const slotNumber = getTimeSlotNumber(appointmentSlot);
  const queuePrefix = `${prefix}${slotNumber}`;
  const key = `QUEUE_${queuePrefix}_${dateKey}_${slotKey}`;
  const current = await store.incrementCounter(key);
  return `${queuePrefix}-${String(current).padStart(3, '0')}`;
}

function generateVerificationCode(formData, queueNumber) {
  const parts = String(formData.appointmentDate || '').split('-').map(Number);
  const month = parts[1] || '';
  const day = parts[2] || '';
  const year = parts[0] ? String(parts[0]).slice(-2) : '';
  const queueParts = String(queueNumber || '').split('-');
  const queuePrefix =
    queueParts[0] ||
    `${getQueueCategoryPrefix(formData.clientCategory)}${getTimeSlotNumber(formData.appointmentSlot)}`;
  const queue = queueParts[1] || '000';
  const initials =
    String(formData.lastName || '').charAt(0).toUpperCase() +
    String(formData.firstName || '').charAt(0).toUpperCase() +
    String(formData.middleName || '').charAt(0).toUpperCase();
  const departmentCode = getDepartmentCode(formData.department);
  const majorCode = getMajorCode(formData.department, formData.Major);
  return `${queuePrefix}${month}${day}${year}-${queue}-${initials}-${departmentCode}${majorCode}`;
}

module.exports = {
  getQueueCategoryPrefix,
  getTimeSlotNumber,
  getDepartmentCode,
  getMajorCode,
  generateQueueNumber,
  generateVerificationCode
};
