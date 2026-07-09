const { BLOCKED_HOLIDAYS_2026 } = require('./config');

function toDateKey(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey) {
  const parts = String(dateKey).split('-').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function stripTime(dateObj) {
  return new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
}

function normalizeDateValue(value) {
  if (!value) return '';
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const parsed = new Date(text);
  if (!isNaN(parsed)) return toDateKey(parsed);
  return '';
}

function normalizeSlot(slot) {
  return String(slot || '').replace(/\s+/g, ' ').trim();
}

function isBlockedDate(dateObj) {
  const day = dateObj.getDay();
  const dateKey = toDateKey(dateObj);
  if (day === 0 || day === 6) return true;
  if (BLOCKED_HOLIDAYS_2026.includes(dateKey)) return true;
  return false;
}

function formatDateLong(dateKey) {
  const parts = String(dateKey || '').split('-').map(Number);
  if (parts.length !== 3) return dateKey;
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  return dateObj.toLocaleDateString('en-US', {
    month: 'long',
    day: '2-digit',
    year: 'numeric'
  });
}

module.exports = {
  toDateKey,
  parseDateKey,
  stripTime,
  normalizeDateValue,
  normalizeSlot,
  isBlockedDate,
  formatDateLong
};
