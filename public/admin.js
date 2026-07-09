let authHeader = sessionStorage.getItem('adminAuthHeader') || '';
let adminConfig = null;
let currentAdmin = null;

const loginScreen = document.getElementById('loginScreen');
const dashboard = document.getElementById('dashboard');
const loginUsername = document.getElementById('loginUsername');
const loginPassword = document.getElementById('loginPassword');
const loginBtn = document.getElementById('loginBtn');
const loginMessage = document.getElementById('loginMessage');
const logoutBtn = document.getElementById('logoutBtn');

const tabBar = document.getElementById('tabBar');
const accountsTabBtn = document.getElementById('accountsTabBtn');

const filterDate = document.getElementById('filterDate');
const filterSearch = document.getElementById('filterSearch');
const filterStatus = document.getElementById('filterStatus');
const todayBtn = document.getElementById('todayBtn');
const clearFilterBtn = document.getElementById('clearFilterBtn');
const exportBtn = document.getElementById('exportBtn');
const resultCount = document.getElementById('resultCount');
const appointmentsBody = document.getElementById('appointmentsBody');
const adminMessage = document.getElementById('adminMessage');
const capacityCard = document.getElementById('capacityCard');
const capacitySummary = document.getElementById('capacitySummary');
const capacityDateLabel = document.getElementById('capacityDateLabel');

const archiveTabBtn = document.getElementById('archiveTabBtn');
const archiveBody = document.getElementById('archiveBody');
const archiveMessage = document.getElementById('archiveMessage');

const notificationBtn = document.getElementById('notificationBtn');
const notificationBadge = document.getElementById('notificationBadge');
const notificationPanel = document.getElementById('notificationPanel');
const notificationList = document.getElementById('notificationList');
const markAllReadBtn = document.getElementById('markAllReadBtn');

const currentUserLabel = document.getElementById('currentUserLabel');
const accountsBody = document.getElementById('accountsBody');
const newAccountUsername = document.getElementById('newAccountUsername');
const newAccountPassword = document.getElementById('newAccountPassword');
const newAccountRole = document.getElementById('newAccountRole');
const createAccountBtn = document.getElementById('createAccountBtn');
const accountMessage = document.getElementById('accountMessage');

// Book-for-client form elements
const bookLastName = document.getElementById('bookLastName');
const bookFirstName = document.getElementById('bookFirstName');
const bookMiddleName = document.getElementById('bookMiddleName');
const bookEmail = document.getElementById('bookEmail');
const bookDepartment = document.getElementById('bookDepartment');
const bookMajor = document.getElementById('bookMajor');
const bookClientCategory = document.getElementById('bookClientCategory');
const bookDate = document.getElementById('bookDate');
const bookSlot = document.getElementById('bookSlot');
const bookDocuments = document.getElementById('bookDocuments');
const bookSubmitBtn = document.getElementById('bookSubmitBtn');
const bookMessage = document.getElementById('bookMessage');

function toDateKey(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function adminFetch(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: authHeader
    }
  });
  if (res.status === 401) {
    sessionStorage.removeItem('adminAuthHeader');
    showLogin('Session expired or invalid credentials. Please log in again.');
    throw new Error('Unauthorized');
  }
  return res;
}

function showLogin(message) {
  dashboard.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  if (message) {
    loginMessage.textContent = message;
    loginMessage.style.display = 'block';
  } else {
    loginMessage.style.display = 'none';
  }
}

// ---------- Tabs ----------
tabBar.addEventListener('click', function (e) {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  switchTab(btn.getAttribute('data-tab'));
});

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tabName));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
}

// ---------- Password show/hide ----------
const EYE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a17.6 17.6 0 0 1-3.1 4.24M6.5 6.6C3.9 8.3 1 12 1 12s4 8 11 8a9.6 9.6 0 0 0 5.1-1.5"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

document.querySelectorAll('.toggle-password-btn').forEach((btn) => {
  btn.innerHTML = EYE_ICON;
  btn.setAttribute('aria-label', 'Show password');
});

document.addEventListener('click', function (e) {
  const btn = e.target.closest('.toggle-password-btn');
  if (!btn) return;
  const targetInput = document.getElementById(btn.getAttribute('data-target'));
  if (!targetInput) return;
  const showing = targetInput.type === 'text';
  targetInput.type = showing ? 'password' : 'text';
  btn.innerHTML = showing ? EYE_ICON : EYE_OFF_ICON;
  btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
});

// ---------- Login / boot ----------
async function showDashboard() {
  // Switch screens first, synchronously, so the UI always responds to a
  // successful login even if something below throws.
  loginScreen.classList.add('hidden');
  dashboard.classList.remove('hidden');
  switchTab('appointments');
  filterDate.value = toDateKey(new Date());

  try {
    const res = await adminFetch('/api/admin/me');
    const data = await res.json();
    currentAdmin = data.admin;
    currentUserLabel.innerHTML = `Logged in as <b>${currentAdmin.username}</b> <span class="role-badge role-${currentAdmin.role}">${currentAdmin.role === 'superadmin' ? 'Super Admin' : 'Admin'}</span>`;
    if (currentAdmin.role === 'superadmin') {
      accountsTabBtn.classList.remove('hidden');
      archiveTabBtn.classList.remove('hidden');
      loadAccounts();
      loadArchive();
    } else {
      accountsTabBtn.classList.add('hidden');
      archiveTabBtn.classList.add('hidden');
    }

    await loadAdminConfig();
    populateDocumentOptions();
    updateMajorOptions();
    await loadAppointments();
    startNotificationPolling();
  } catch (err) {
    if (err.message !== 'Unauthorized') {
      showAdminMessage('Something went wrong loading the dashboard: ' + err.message, 'error');
    }
  }
}

loginBtn.addEventListener('click', async function () {
  const username = loginUsername.value.trim();
  const password = loginPassword.value;
  if (!username || !password) {
    loginMessage.textContent = 'Enter both a username and password.';
    loginMessage.style.display = 'block';
    return;
  }
  const candidate = 'Basic ' + btoa(`${username}:${password}`);
  loginBtn.disabled = true;
  loginBtn.textContent = 'Logging in...';
  try {
    const res = await fetch('/api/admin/appointments', {
      headers: { Authorization: candidate }
    });
    if (res.ok) {
      authHeader = candidate;
      sessionStorage.setItem('adminAuthHeader', authHeader);
      loginMessage.style.display = 'none';
      await showDashboard();
    } else {
      const body = await res.json().catch(() => ({}));
      loginMessage.textContent = body.error || 'Invalid username or password.';
      loginMessage.style.display = 'block';
    }
  } catch (err) {
    loginMessage.textContent = 'Could not reach the server: ' + err.message;
    loginMessage.style.display = 'block';
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = 'Log In';
  }
});

[loginUsername, loginPassword].forEach((el) => {
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loginBtn.click();
  });
});

logoutBtn.addEventListener('click', function () {
  sessionStorage.removeItem('adminAuthHeader');
  authHeader = '';
  stopNotificationPolling();
  showLogin();
});

// ---------- Filters / appointments list ----------
todayBtn.addEventListener('click', function () {
  filterDate.value = toDateKey(new Date());
  loadAppointments();
});

clearFilterBtn.addEventListener('click', function () {
  filterDate.value = '';
  filterSearch.value = '';
  filterStatus.value = '';
  loadAppointments();
});

filterDate.addEventListener('change', loadAppointments);
filterStatus.addEventListener('change', loadAppointments);
let searchDebounce = null;
filterSearch.addEventListener('input', function () {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(loadAppointments, 300);
});

// CSV export must go through adminFetch (with the Authorization header) —
// a plain <a href> link can't attach that header, so the browser would hit
// the endpoint unauthenticated and download the JSON error instead of a CSV.
exportBtn.addEventListener('click', async function () {
  exportBtn.disabled = true;
  const originalText = exportBtn.textContent;
  exportBtn.textContent = 'Exporting...';
  try {
    const params = new URLSearchParams();
    if (filterDate.value) {
      params.set('start', filterDate.value);
      params.set('end', filterDate.value);
    }
    const res = await adminFetch(`/api/admin/export.csv?${params.toString()}`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Export failed.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filterDate.value ? `appointments-${filterDate.value}.csv` : 'appointments.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    showAdminMessage(err.message, 'error');
  } finally {
    exportBtn.disabled = false;
    exportBtn.textContent = originalText;
  }
});

async function loadCapacitySummary(dateKey) {
  if (!dateKey) {
    capacityCard.style.display = 'none';
    return;
  }
  try {
    const res = await adminFetch(`/api/admin/capacity-summary?date=${dateKey}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load capacity summary.');
    capacityCard.style.display = 'block';
    capacityDateLabel.textContent = `- ${data.formattedDate}`;
    const slotsHtml = data.slots
      .map((s) => {
        return `<div class="capacity-pill ${data.dayFull ? 'full' : ''}"><b>${s.slot}</b><br>${s.used} booked</div>`;
      })
      .join('');
    capacitySummary.innerHTML = `
      <div class="capacity-day-summary">${data.usedDay} / ${data.limitDay} appointments booked today</div>
      <div class="capacity-grid">${slotsHtml}</div>
    `;
  } catch (err) {
    capacityCard.style.display = 'none';
  }
}

function statusBadge(status) {
  const s = status || 'booked';
  const label = s.charAt(0).toUpperCase() + s.slice(1).replace('-', ' ');
  return `<span class="status-badge status-${s}">${label}</span>`;
}

function renderRows(appointments) {
  appointmentsBody.innerHTML = '';
  resultCount.textContent = `(${appointments.length})`;

  if (appointments.length === 0) {
    appointmentsBody.innerHTML =
      '<tr><td colspan="10" style="text-align:center; color:#888; padding:24px;">No appointments found.</td></tr>';
    return;
  }

  appointments.forEach((row) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${row.dateKey}</td>
      <td>${row.slot}</td>
      <td>${row.fullName}</td>
      <td>${row.email}</td>
      <td>${row.department || ''}<br><span style="color:#666;">${row.major || ''}</span></td>
      <td>${row.requestedDocuments || ''}</td>
      <td>${row.queueNumber || ''}</td>
      <td>${row.verificationCode || ''}</td>
      <td>${statusBadge(row.status)}</td>
      <td>
        <div class="row-actions">
          <select data-id="${row.id}" class="status-select">
            <option value="booked" ${row.status === 'booked' || !row.status ? 'selected' : ''}>Booked</option>
            <option value="attended" ${row.status === 'attended' ? 'selected' : ''}>Attended</option>
            <option value="no-show" ${row.status === 'no-show' ? 'selected' : ''}>No-show</option>
            <option value="cancelled" ${row.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
          </select>
          <button type="button" class="delete-btn" data-id="${row.id}">Delete</button>
        </div>
      </td>
    `;
    appointmentsBody.appendChild(tr);
  });

  document.querySelectorAll('.status-select').forEach((select) => {
    select.addEventListener('change', async function () {
      const id = this.getAttribute('data-id');
      const status = this.value;
      try {
        const res = await adminFetch(`/api/admin/appointments/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update status.');
        showAdminMessage('Status updated.', 'success');
        loadAppointments();
      } catch (err) {
        showAdminMessage(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.delete-btn').forEach((btn) => {
    btn.addEventListener('click', async function () {
      const id = this.getAttribute('data-id');
      if (!confirm('Move this appointment to the archive? A super admin will be able to restore it later if needed.')) return;
      try {
        const res = await adminFetch(`/api/admin/appointments/${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to archive.');
        showAdminMessage('Appointment moved to archive.', 'success');
        loadAppointments();
        if (currentAdmin && currentAdmin.role === 'superadmin') loadArchive();
      } catch (err) {
        showAdminMessage(err.message, 'error');
      }
    });
  });
}

function showAdminMessage(text, type) {
  adminMessage.textContent = text;
  adminMessage.className = `message ${type}`;
  adminMessage.style.display = 'block';
  setTimeout(() => {
    adminMessage.style.display = 'none';
  }, 4000);
}

async function loadAppointments() {
  const params = new URLSearchParams();
  if (filterDate.value) params.set('date', filterDate.value);
  if (filterSearch.value.trim()) params.set('q', filterSearch.value.trim());
  if (filterStatus.value) params.set('status', filterStatus.value);

  try {
    const res = await adminFetch(`/api/admin/appointments?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load appointments.');
    renderRows(data.appointments);
  } catch (err) {
    if (err.message !== 'Unauthorized') {
      showAdminMessage(err.message, 'error');
    }
  }
  loadCapacitySummary(filterDate.value);
}

// ---------- Book Appointment for a Client ----------

async function loadAdminConfig() {
  try {
    const res = await adminFetch('/api/config');
    adminConfig = await res.json();
  } catch (err) {
    adminConfig = adminConfig || { courseOptions: {}, documentMinutes: {}, timeSlots: [] };
  }
}

function populateDocumentOptions() {
  bookDocuments.innerHTML = '';
  Object.keys((adminConfig && adminConfig.documentMinutes) || {}).forEach((doc) => {
    const option = document.createElement('option');
    option.value = doc;
    option.textContent = doc;
    bookDocuments.appendChild(option);
  });
}

function updateMajorOptions() {
  const department = bookDepartment.value;
  bookMajor.innerHTML = '<option value="">Select Major</option>';

  if (department === 'Institute of Human Kinetics') {
    bookMajor.innerHTML =
      '<option value="Bachelor of Science in Physical Education">Bachelor of Science in Physical Education</option>';
    return;
  }
  if (department === 'Institute of Computer Studies') {
    bookMajor.innerHTML =
      '<option value="Bachelor of Science in Information Technology">Bachelor of Science in Information Technology</option>';
    return;
  }
  if (department === 'Institute of Architecture') {
    bookMajor.innerHTML = '<option value="Bachelor of Science in Architecture">Bachelor of Science in Architecture</option>';
    return;
  }
  const courseOptions = (adminConfig && adminConfig.courseOptions) || {};
  if (courseOptions[department]) {
    courseOptions[department].forEach((course) => {
      const option = document.createElement('option');
      option.value = course;
      option.textContent = course;
      bookMajor.appendChild(option);
    });
  }
}
bookDepartment.addEventListener('change', updateMajorOptions);

async function updateSlotOptionsForDate() {
  bookSlot.innerHTML = '<option value="">Loading...</option>';
  const dateKey = bookDate.value;
  if (!dateKey) {
    bookSlot.innerHTML = '<option value="">Select date first</option>';
    return;
  }
  try {
    const res = await adminFetch(`/api/admin/capacity-summary?date=${dateKey}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load slots.');
    bookSlot.innerHTML = '';
    data.slots.forEach((s) => {
      const option = document.createElement('option');
      option.value = s.slot;
      option.textContent = `${s.slot} (${s.used} booked)${data.dayFull ? ' - DAY FULL' : ''}`;
      option.disabled = data.dayFull;
      bookSlot.appendChild(option);
    });
  } catch (err) {
    bookSlot.innerHTML = '<option value="">Failed to load slots</option>';
  }
}
bookDate.addEventListener('change', updateSlotOptionsForDate);

bookSubmitBtn.addEventListener('click', async function () {
  const selectedDocs = Array.from(bookDocuments.selectedOptions).map((o) => o.value);

  if (!bookLastName.value.trim() || !bookFirstName.value.trim()) {
    return showBookMessage('Please enter the client\'s first and last name.', 'error');
  }
  if (!bookEmail.value.trim()) {
    return showBookMessage('Please enter the client\'s email address.', 'error');
  }
  if (!bookDepartment.value || !bookMajor.value) {
    return showBookMessage('Please select a department and major.', 'error');
  }
  if (!bookDate.value || !bookSlot.value) {
    return showBookMessage('Please select an appointment date and time slot.', 'error');
  }
  if (selectedDocs.length === 0) {
    return showBookMessage('Please select at least one requested document.', 'error');
  }

  const formData = {
    lastName: bookLastName.value.trim(),
    firstName: bookFirstName.value.trim(),
    middleName: bookMiddleName.value.trim(),
    emailAddress: bookEmail.value.trim(),
    department: bookDepartment.value,
    Major: bookMajor.value,
    clientCategory: bookClientCategory.value,
    requestedDocuments: selectedDocs,
    appointmentDate: bookDate.value,
    appointmentSlot: bookSlot.value
  };

  bookSubmitBtn.disabled = true;
  bookSubmitBtn.textContent = 'Booking...';
  try {
    const res = await adminFetch('/api/admin/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    const data = await res.json();
    if (data.success) {
      showBookMessage(data.message, 'success');
      [bookLastName, bookFirstName, bookMiddleName, bookEmail].forEach((el) => (el.value = ''));
      bookDepartment.value = '';
      updateMajorOptions();
      bookDate.value = '';
      bookSlot.innerHTML = '<option value="">Select date first</option>';
      Array.from(bookDocuments.options).forEach((o) => (o.selected = false));
      loadAppointments();
    } else {
      showBookMessage(data.message || 'Booking failed.', 'error');
    }
  } catch (err) {
    showBookMessage(err.message, 'error');
  } finally {
    bookSubmitBtn.disabled = false;
    bookSubmitBtn.textContent = 'Book Appointment';
  }
});

function showBookMessage(text, type) {
  bookMessage.textContent = text;
  bookMessage.className = `message ${type}`;
  bookMessage.style.display = 'block';
}

// ---------- Admin Accounts (super admin only) ----------

function roleBadge(role) {
  const label = role === 'superadmin' ? 'Super Admin' : 'Admin';
  return `<span class="role-badge role-${role}">${label}</span>`;
}

async function loadAccounts() {
  try {
    const res = await adminFetch('/api/admin/accounts');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load accounts.');
    renderAccounts(data.accounts);
  } catch (err) {
    if (err.message !== 'Unauthorized') showAccountMessage(err.message, 'error');
  }
}

function renderAccounts(accounts) {
  accountsBody.innerHTML = '';
  accounts.forEach((acc) => {
    const isSelf = currentAdmin && acc.id === currentAdmin.id;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${acc.username}${isSelf ? ' <span style="color:#888;">(you)</span>' : ''}</td>
      <td>${roleBadge(acc.role)}</td>
      <td>${acc.disabled ? '<span class="status-badge status-cancelled">Disabled</span>' : '<span class="status-badge status-attended">Active</span>'}</td>
      <td>${new Date(acc.createdAt).toLocaleDateString()}</td>
      <td>
        <div class="row-actions">
          ${
            isSelf
              ? '<span style="color:#888; font-size:13px;">—</span>'
              : acc.disabled
              ? `<button type="button" class="enable-account-btn" data-id="${acc.id}">Re-enable</button>`
              : `<button type="button" class="delete-btn disable-account-btn" data-id="${acc.id}">Offboard (disable)</button>`
          }
        </div>
      </td>
    `;
    accountsBody.appendChild(tr);
  });

  document.querySelectorAll('.disable-account-btn').forEach((btn) => {
    btn.addEventListener('click', async function () {
      const id = this.getAttribute('data-id');
      if (!confirm('Disable this admin account? They will no longer be able to log in.')) return;
      await setAccountDisabled(id, true);
    });
  });
  document.querySelectorAll('.enable-account-btn').forEach((btn) => {
    btn.addEventListener('click', async function () {
      const id = this.getAttribute('data-id');
      await setAccountDisabled(id, false);
    });
  });
}

async function setAccountDisabled(id, disabled) {
  try {
    const res = await adminFetch(`/api/admin/accounts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ disabled })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || data.message || 'Failed to update account.');
    showAccountMessage(disabled ? 'Account disabled.' : 'Account re-enabled.', 'success');
    loadAccounts();
  } catch (err) {
    showAccountMessage(err.message, 'error');
  }
}

createAccountBtn.addEventListener('click', async function () {
  const username = newAccountUsername.value.trim();
  const password = newAccountPassword.value;
  const role = newAccountRole.value;

  if (!username) return showAccountMessage('Enter a username.', 'error');
  if (!password || password.length < 6) return showAccountMessage('Password must be at least 6 characters.', 'error');

  createAccountBtn.disabled = true;
  createAccountBtn.textContent = 'Creating...';
  try {
    const res = await adminFetch('/api/admin/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, role })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to create account.');
    showAccountMessage(`Account "${username}" created.`, 'success');
    newAccountUsername.value = '';
    newAccountPassword.value = '';
    newAccountRole.value = 'admin';
    loadAccounts();
  } catch (err) {
    showAccountMessage(err.message, 'error');
  } finally {
    createAccountBtn.disabled = false;
    createAccountBtn.textContent = 'Create Account';
  }
});

function showAccountMessage(text, type) {
  accountMessage.textContent = text;
  accountMessage.className = `message ${type}`;
  accountMessage.style.display = 'block';
}

// ---------- Archive (super admin only) ----------

async function loadArchive() {
  try {
    const res = await adminFetch('/api/admin/archive');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load archive.');
    renderArchive(data.archived);
  } catch (err) {
    if (err.message !== 'Unauthorized') showArchiveMessage(err.message, 'error');
  }
}

function renderArchive(rows) {
  archiveBody.innerHTML = '';

  if (rows.length === 0) {
    archiveBody.innerHTML =
      '<tr><td colspan="8" style="text-align:center; color:#888; padding:24px;">Archive is empty.</td></tr>';
    return;
  }

  rows.forEach((row) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${row.dateKey || ''}</td>
      <td>${row.slot || ''}</td>
      <td>${row.fullName || ''}</td>
      <td>${row.email || ''}</td>
      <td>${statusBadge(row.status)}</td>
      <td>${row.archivedBy || ''}</td>
      <td>${row.archivedAt ? new Date(row.archivedAt).toLocaleString() : ''}</td>
      <td>
        <div class="row-actions">
          <button type="button" class="restore-btn" data-id="${row.id}">Restore</button>
          <button type="button" class="delete-btn purge-btn" data-id="${row.id}">Delete Permanently</button>
        </div>
      </td>
    `;
    archiveBody.appendChild(tr);
  });

  document.querySelectorAll('.restore-btn').forEach((btn) => {
    btn.addEventListener('click', async function () {
      const id = this.getAttribute('data-id');
      try {
        const res = await adminFetch(`/api/admin/archive/${id}/restore`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to restore.');
        showArchiveMessage('Appointment restored.', 'success');
        loadArchive();
        loadAppointments();
      } catch (err) {
        showArchiveMessage(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.purge-btn').forEach((btn) => {
    btn.addEventListener('click', async function () {
      const id = this.getAttribute('data-id');
      if (!confirm('Permanently delete this appointment? This cannot be undone.')) return;
      try {
        const res = await adminFetch(`/api/admin/archive/${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to delete.');
        showArchiveMessage('Appointment permanently deleted.', 'success');
        loadArchive();
      } catch (err) {
        showArchiveMessage(err.message, 'error');
      }
    });
  });
}

function showArchiveMessage(text, type) {
  archiveMessage.textContent = text;
  archiveMessage.className = `message ${type}`;
  archiveMessage.style.display = 'block';
  setTimeout(() => {
    archiveMessage.style.display = 'none';
  }, 4000);
}

// ---------- Notifications ----------

let notificationPollTimer = null;

function startNotificationPolling() {
  loadNotifications();
  stopNotificationPolling();
  notificationPollTimer = setInterval(loadNotifications, 25000);
}

function stopNotificationPolling() {
  if (notificationPollTimer) {
    clearInterval(notificationPollTimer);
    notificationPollTimer = null;
  }
}

async function loadNotifications() {
  try {
    const res = await adminFetch('/api/admin/notifications');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load notifications.');
    renderNotifications(data.appointments, data.count);
  } catch (err) {
    // Fail quietly — notifications are a nice-to-have, not core functionality.
  }
}

function renderNotifications(appointments, count) {
  if (count > 0) {
    notificationBadge.textContent = count > 99 ? '99+' : String(count);
    notificationBadge.classList.remove('hidden');
  } else {
    notificationBadge.classList.add('hidden');
  }

  if (!appointments || appointments.length === 0) {
    notificationList.innerHTML = '<div class="notification-empty">No new appointments.</div>';
    return;
  }

  notificationList.innerHTML = appointments
    .map(
      (row) => `
    <button type="button" class="notification-item" data-queue="${row.queueNumber || ''}" data-email="${row.email || ''}">
      <div class="notif-name">${row.fullName || 'New appointment'}</div>
      <div class="notif-meta">${row.dateKey || ''} ${row.slot || ''} &middot; ${row.department || ''}</div>
    </button>
  `
    )
    .join('');

  document.querySelectorAll('.notification-item').forEach((item) => {
    item.addEventListener('click', function () {
      const q = this.getAttribute('data-queue') || this.getAttribute('data-email');
      notificationPanel.classList.add('hidden');
      switchTab('appointments');
      filterDate.value = '';
      filterStatus.value = '';
      filterSearch.value = q;
      loadAppointments();
    });
  });
}

notificationBtn.addEventListener('click', function (e) {
  e.stopPropagation();
  notificationPanel.classList.toggle('hidden');
});

document.addEventListener('click', function (e) {
  if (notificationPanel.classList.contains('hidden')) return;
  if (notificationPanel.contains(e.target) || notificationBtn.contains(e.target)) return;
  notificationPanel.classList.add('hidden');
});

markAllReadBtn.addEventListener('click', async function () {
  try {
    await adminFetch('/api/admin/notifications/seen', { method: 'POST' });
    loadNotifications();
  } catch (err) {
    // ignore — will retry on next poll
  }
});

// --- Boot ---
if (authHeader) {
  adminFetch('/api/admin/appointments')
    .then((res) => {
      if (res.ok) {
        showDashboard();
      } else {
        showLogin();
      }
    })
    .catch(() => showLogin());
} else {
  showLogin();
}
