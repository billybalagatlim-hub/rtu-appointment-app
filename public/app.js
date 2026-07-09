let config = null;
let currentYear = new Date().getFullYear();
let currentMonth = new Date().getMonth() + 1;
let currentAvailability = null;
let selectedDateKey = '';
let selectedSlot = '';
let pendingFormData = null;

const formSections = document.getElementById('formSections');
const torSection = document.getElementById('torSection');
const transferSection = document.getElementById('transferSection');
const certificationSection = document.getElementById('certificationSection');
const diplomaSection = document.getElementById('diplomaSection');
const cavSection = document.getElementById('cavSection');
const torOthersCheck = document.getElementById('torOthersCheck');
const torOthersField = document.getElementById('torOthersField');
const certOthersCheck = document.getElementById('certOthersCheck');
const certOthersField = document.getElementById('certOthersField');
const departmentSelect = document.getElementById('department');
const majorSelect = document.getElementById('Major');
const calendarGrid = document.getElementById('calendarGrid');
const calendarMonthLabel = document.getElementById('calendarMonthLabel');
const calendarYearLabel = document.getElementById('calendarYearLabel');
const slotGrid = document.getElementById('slotGrid');
const appointmentDateDisplay = document.getElementById('appointmentDateDisplay');
const appointmentDateInput = document.getElementById('appointmentDate');
const appointmentSlotDisplay = document.getElementById('appointmentSlotDisplay');
const appointmentSlotInput = document.getElementById('appointmentSlot');
const slotPanelTitle = document.getElementById('slotPanelTitle');
const form = document.getElementById('requestForm');
const submitBtn = document.getElementById('submitBtn');
const messageBox = document.getElementById('messageBox');
const confirmBox = document.getElementById('confirmBox');
const confirmContent = document.getElementById('confirmContent');
const confirmSubmitBtn = document.getElementById('confirmSubmitBtn');
const editBtn = document.getElementById('editBtn');

document.getElementById('docTOR').addEventListener('change', function () {
  toggleDocumentGroup('torSection', this);
  clearSelectedAppointment();
  loadAvailability();
});
document.getElementById('docTransfer').addEventListener('change', function () {
  toggleSection(transferSection, this.checked);
  clearSelectedAppointment();
  loadAvailability();
});
document.getElementById('docCertification').addEventListener('change', function () {
  toggleDocumentGroup('certificationSection', this);
  clearSelectedAppointment();
  loadAvailability();
});
document.getElementById('docDiploma').addEventListener('change', function () {
  toggleSection(diplomaSection, this.checked);
  clearSelectedAppointment();
  loadAvailability();
});
document.getElementById('docCAV').addEventListener('change', function () {
  toggleSection(cavSection, this.checked);
  clearSelectedAppointment();
  loadAvailability();
});
document.querySelectorAll('#torSection input[type="checkbox"]').forEach((cb) => {
  cb.addEventListener('change', function () {
    if (cb.id === 'torOthersCheck') toggleOtherFields();
    clearSelectedAppointment();
    loadAvailability();
  });
});
document.querySelectorAll('#certificationSection input[type="checkbox"]').forEach((cb) => {
  cb.addEventListener('change', function () {
    if (cb.id === 'certOthersCheck') toggleOtherFields();
    clearSelectedAppointment();
    loadAvailability();
  });
});

document.getElementById('prevMonthBtn').addEventListener('click', function () {
  currentMonth -= 1;
  if (currentMonth < 1) currentMonth = 12;
  clearSelectedAppointment();
  loadAvailability();
});
document.getElementById('nextMonthBtn').addEventListener('click', function () {
  currentMonth += 1;
  if (currentMonth > 12) currentMonth = 1;
  clearSelectedAppointment();
  loadAvailability();
});
document.getElementById('prevYearBtn').addEventListener('click', function () {
  currentYear -= 1;
  clearSelectedAppointment();
  loadAvailability();
});
document.getElementById('nextYearBtn').addEventListener('click', function () {
  currentYear += 1;
  clearSelectedAppointment();
  loadAvailability();
});

function toggleSection(section, show) {
  if (show) {
    section.classList.add('active');
  } else {
    section.classList.remove('active');
    clearInputs(section);
  }
}

function clearInputs(section) {
  const inputs = section.querySelectorAll('input');
  inputs.forEach((input) => {
    if (input.type === 'checkbox' || input.type === 'radio') {
      input.checked = false;
    } else if (input.type !== 'hidden') {
      input.value = '';
    }
  });
}

function toggleDocumentGroup(sectionId, checkbox) {
  const section = document.getElementById(sectionId);
  toggleSection(section, checkbox.checked);
  if (!checkbox.checked) {
    clearInputs(section);
  }
}

function toggleOtherFields() {
  torOthersField.classList.toggle('hidden', !torOthersCheck.checked);
  if (!torOthersCheck.checked) {
    document.getElementById('torOthers').value = '';
  }
  certOthersField.classList.toggle('hidden', !certOthersCheck.checked);
  if (!certOthersCheck.checked) {
    document.getElementById('certificationOthers').value = '';
  }
}

function getRequestedDocuments() {
  const selected = [];
  document.querySelectorAll('#torSection input[type="checkbox"]:checked').forEach((cb) => {
    selected.push(cb.value);
  });
  document.querySelectorAll('#certificationSection input[type="checkbox"]:checked').forEach((cb) => {
    selected.push(cb.value);
  });
  if (document.getElementById('docTransfer').checked) {
    selected.push('Transfer Credentials');
  }
  if (document.getElementById('docDiploma').checked) {
    selected.push('Diploma');
  }
  if (document.getElementById('docCAV').checked) {
    selected.push('Certification, Authentication and Verification (CAV)');
  }
  return selected;
}

function updateMajorOptions() {
  const department = departmentSelect.value;
  majorSelect.innerHTML = '<option value="">Select Major</option>';
  majorSelect.disabled = false;
  majorSelect.style.pointerEvents = 'auto';
  majorSelect.style.backgroundColor = '#fff';
  majorSelect.style.color = '#111';

  if (department === 'Institute of Human Kinetics') {
    majorSelect.innerHTML =
      '<option value="Bachelor of Science in Physical Education">Bachelor of Science in Physical Education</option>';
    majorSelect.value = 'Bachelor of Science in Physical Education';
    majorSelect.style.pointerEvents = 'none';
    return;
  }
  if (department === 'Institute of Computer Studies') {
    majorSelect.innerHTML =
      '<option value="Bachelor of Science in Information Technology">Bachelor of Science in Information Technology</option>';
    majorSelect.value = 'Bachelor of Science in Information Technology';
    majorSelect.style.pointerEvents = 'none';
    return;
  }
  if (department === 'Institute of Architecture') {
    majorSelect.innerHTML =
      '<option value="Bachelor of Science in Architecture">Bachelor of Science in Architecture</option>';
    majorSelect.value = 'Bachelor of Science in Architecture';
    majorSelect.style.pointerEvents = 'none';
    return;
  }
  const courseOptions = (config && config.courseOptions) || {};
  if (courseOptions[department]) {
    courseOptions[department].forEach((course) => {
      const option = document.createElement('option');
      option.value = course;
      option.textContent = course;
      majorSelect.appendChild(option);
    });
  }
}

function clearSelectedAppointment() {
  selectedDateKey = '';
  selectedSlot = '';
  appointmentDateInput.value = '';
  appointmentDateDisplay.value = '';
  appointmentSlotInput.value = '';
  appointmentSlotDisplay.value = '';
  slotPanelTitle.textContent = 'Select Time';
  slotGrid.innerHTML = '';
}

async function loadConfig() {
  try {
    const res = await fetch('/api/config');
    config = await res.json();
    loadAvailability();
  } catch (error) {
    showMessage('Failed to load app config.', 'error');
  }
}

async function loadAvailability() {
  try {
    const res = await fetch(`/api/availability?year=${currentYear}&month=${currentMonth}`);
    const response = await res.json();
    if (!res.ok) throw new Error(response.error || 'Failed to load availability.');
    currentAvailability = response;
    if (selectedDateKey) {
      const selectedDateData = currentAvailability?.availability?.[selectedDateKey];
      const selectedSlotData = selectedDateData?.slots?.[selectedSlot];
      if (!selectedDateData || !selectedDateData.isAvailable || !selectedSlotData || !selectedSlotData.isAvailable) {
        clearSelectedAppointment();
      }
    }
    renderCalendar();
    renderSlots();
  } catch (error) {
    showMessage(error.message || 'Failed to load availability.', 'error');
  }
}

function renderCalendar() {
  const firstDay = new Date(currentYear, currentMonth - 1, 1);
  const lastDay = new Date(currentYear, currentMonth, 0);
  calendarMonthLabel.textContent = firstDay.toLocaleString('en-US', { month: 'long' });
  calendarYearLabel.textContent = String(currentYear);
  calendarGrid.innerHTML = '';

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  dayNames.forEach((name) => {
    const cell = document.createElement('div');
    cell.className = 'weekday';
    cell.textContent = name;
    calendarGrid.appendChild(cell);
  });

  const startDay = firstDay.getDay();
  for (let i = 0; i < startDay; i++) {
    const empty = document.createElement('div');
    empty.className = 'day-cell empty';
    calendarGrid.appendChild(empty);
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const dateObj = new Date(currentYear, currentMonth - 1, day);
    const dateKey = toDateKey(dateObj);
    const data = currentAvailability?.availability?.[dateKey];
    const cell = document.createElement('div');
    cell.className = 'day-cell';
    const today = stripTime(new Date());
    const isPast = stripTime(dateObj) < today;
    const hasAvailableSlots = data && Object.values(data.slots || {}).some((slot) => slot.isAvailable);
    const isAvailable = data && !data.isBlocked && !isPast && hasAvailableSlots;

    if (isAvailable) {
      cell.classList.add('available');
    } else {
      cell.classList.add('blocked');
    }
    if (selectedDateKey === dateKey) {
      cell.classList.add('selected');
    }
    cell.textContent = day;

    cell.addEventListener('click', function () {
      if (!isAvailable) return;
      selectedDateKey = dateKey;
      selectedSlot = '';
      appointmentDateInput.value = dateKey;
      appointmentDateDisplay.value = formatDateLong(dateObj);
      appointmentSlotInput.value = '';
      appointmentSlotDisplay.value = '';
      slotPanelTitle.textContent = `Select Time (${formatDateHeader(dateObj)})`;
      renderCalendar();
      renderSlots();
    });

    calendarGrid.appendChild(cell);
  }
}

function renderSlots() {
  slotGrid.innerHTML = '';
  if (!selectedDateKey || !currentAvailability?.availability?.[selectedDateKey]) {
    slotPanelTitle.textContent = 'Select Time';
    return;
  }
  const selectedDateObj = parseDateKeyClient(selectedDateKey);
  slotPanelTitle.textContent = `Select Time (${formatDateHeader(selectedDateObj)})`;
  const slotData = currentAvailability.availability[selectedDateKey].slots;

  (config.timeSlots || []).forEach((rawSlot) => {
    const slot = normalizeSlotClient(rawSlot);
    const data = slotData[slot];
    const btn = document.createElement('div');
    btn.className = 'time-slot';
    btn.classList.add(data && data.isAvailable ? 'available' : 'blocked');
    if (selectedSlot === slot) {
      btn.classList.add('selected');
    }
    btn.textContent = slot;
    if (data && data.isAvailable) {
      btn.addEventListener('click', function () {
        selectedSlot = slot;
        appointmentSlotInput.value = slot;
        appointmentSlotDisplay.value = slot;
        renderSlots();
      });
    }
    slotGrid.appendChild(btn);
  });
}

function toDateKey(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function stripTime(dateObj) {
  return new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
}

function formatDateLong(dateObj) {
  return dateObj.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatDateHeader(dateObj) {
  const day = dateObj.getDate();
  const month = dateObj.toLocaleString('en-US', { month: 'short' });
  const year = dateObj.getFullYear();
  return `${day} ${month} ${year}`;
}

function parseDateKeyClient(dateKey) {
  const parts = String(dateKey).split('-').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function normalizeSlotClient(slot) {
  return String(slot || '').replace(/\s+/g, ' ').trim();
}

function getRadioValue(name) {
  const selected = document.querySelector(`input[name="${name}"]:checked`);
  return selected ? selected.value : '';
}

function showMessage(text, type) {
  messageBox.innerHTML = text;
  messageBox.className = `message ${type}`;
  messageBox.style.display = 'block';
}

departmentSelect.addEventListener('change', updateMajorOptions);

form.addEventListener('submit', async function (e) {
  e.preventDefault();
  const requestedDocuments = getRequestedDocuments();
  if (requestedDocuments.length === 0) {
    showMessage('Please select at least one requested document type.', 'error');
    return;
  }
  if (!appointmentDateInput.value) {
    showMessage('Please select an appointment date.', 'error');
    return;
  }
  if (!appointmentSlotInput.value) {
    showMessage('Please select an appointment time slot.', 'error');
    return;
  }
  const department = departmentSelect.value;
  const major = majorSelect.value;
  if (!major) {
    showMessage('Please select a major.', 'error');
    return;
  }
  const clientCategory = getRadioValue('clientCategory');
  if (!clientCategory) {
    showMessage('Please select a client category.', 'error');
    return;
  }

  const formData = {
    lastName: document.getElementById('lastName').value.trim(),
    firstName: document.getElementById('firstName').value.trim(),
    middleName: document.getElementById('middleName').value.trim(),
    emailAddress: document.getElementById('emailAddress').value.trim(),
    department: department,
    Major: major,
    clientCategory: clientCategory,
    requestedDocuments: requestedDocuments,
    torOthers: document.getElementById('torOthers').value.trim(),
    transferType: getRadioValue('transferType'),
    certificationOthers: document.getElementById('certificationOthers').value.trim(),
    diplomaNote: document.getElementById('diplomaNote').value,
    cavType: getRadioValue('cavType'),
    appointmentDate: appointmentDateInput.value,
    appointmentSlot: appointmentSlotInput.value
  };

  submitBtn.disabled = true;
  submitBtn.textContent = 'Loading...';

  try {
    const res = await fetch('/api/check-capacity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    const check = await res.json();
    submitBtn.disabled = false;
    submitBtn.textContent = 'Review Details';

    if (!check.canBook) {
      showMessage(check.message || 'Selected appointment slot is no longer available.', 'error');
      clearSelectedAppointment();
      loadAvailability();
      return;
    }

    pendingFormData = formData;
    const docsText = requestedDocuments.join('<br>');
    confirmContent.innerHTML = `
      <p><b>Date:</b> ${appointmentDateDisplay.value}</p>
      <p><b>Time:</b> ${appointmentSlotInput.value}</p>
      <p><b>Name:</b> ${formData.lastName}, ${formData.firstName} ${formData.middleName || ''}</p>
      <p><b>Email:</b> ${formData.emailAddress}</p>
      <p><b>Department:</b> ${formData.department}</p>
      <p><b>Major:</b> ${formData.Major}</p>
      <p><b>Client Category:</b> ${formData.clientCategory}</p>
      <p><b>Requested Documents:</b><br>${docsText}</p>
    `;
    formSections.style.display = 'none';
    confirmBox.classList.add('active');
    messageBox.style.display = 'none';
    confirmBox.scrollIntoView({ behavior: 'smooth' });
  } catch (error) {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Review Details';
    showMessage(error.message || 'Capacity checking failed.', 'error');
  }
});

confirmSubmitBtn.addEventListener('click', async function () {
  if (!pendingFormData) return;
  confirmSubmitBtn.disabled = true;
  confirmSubmitBtn.textContent = 'Submitting...';

  try {
    const res = await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pendingFormData)
    });
    const response = await res.json();
    confirmSubmitBtn.disabled = false;
    confirmSubmitBtn.textContent = 'Confirm and Submit';

    if (response.success) {
      formSections.style.display = 'none';
      confirmBox.classList.remove('active');
      showMessage(
        'Appointment confirmed. Please <b>check your email</b> for your appointment details and <b>gate pass</b>. Thank you!',
        'success'
      );
      pendingFormData = null;
      form.reset();
      toggleSection(torSection, false);
      toggleSection(transferSection, false);
      toggleSection(certificationSection, false);
      toggleSection(diplomaSection, false);
      toggleSection(cavSection, false);
      updateMajorOptions();
      toggleOtherFields();
      clearSelectedAppointment();
      loadAvailability();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      showMessage(response.message || 'Submission failed.', 'error');
    }
  } catch (error) {
    confirmSubmitBtn.disabled = false;
    confirmSubmitBtn.textContent = 'Confirm and Submit';
    showMessage(error.message || 'Submission failed.', 'error');
  }
});

editBtn.addEventListener('click', function () {
  formSections.style.display = 'block';
  confirmBox.classList.remove('active');
  pendingFormData = null;
});

window.addEventListener('load', function () {
  const privacyCheck = document.getElementById('privacyCheck');
  const agreeBtn = document.getElementById('agreeBtn');
  const privacyOverlay = document.getElementById('privacyOverlay');
  agreeBtn.disabled = true;
  privacyCheck.addEventListener('change', function () {
    agreeBtn.disabled = !privacyCheck.checked;
  });
  agreeBtn.addEventListener('click', function () {
    if (!privacyCheck.checked) return;
    privacyOverlay.style.display = 'none';
  });
});

updateMajorOptions();
toggleOtherFields();
loadConfig();
