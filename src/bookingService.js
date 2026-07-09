// Shared booking logic used by both the public booking form (POST /api/submit)
// and the admin "book on behalf of a client" feature (POST /api/admin/appointments).
// Keeping this in one place means both paths always enforce the same
// validation, capacity limits, queue numbering, PDF generation, and email.

const { TIME_SLOTS } = require('./config');
const { normalizeDateValue, normalizeSlot, isBlockedDate, parseDateKey } = require('./dateUtils');
const capacity = require('./capacity');
const queue = require('./queue');
const store = require('./store');
const { generateGatePassPdf } = require('./pdfGatePass');
const { sendConfirmationEmail } = require('./email');

async function createAppointment(formData) {
  const requestedDocuments = capacity.validateRequestedDocuments(formData.requestedDocuments);
  const appointmentDate = normalizeDateValue(formData.appointmentDate);
  const appointmentSlot = normalizeSlot(formData.appointmentSlot);

  if (!formData.emailAddress) {
    throw new Error('Please enter an email address.');
  }
  if (await store.hasExistingAppointmentByEmail(formData.emailAddress, appointmentDate)) {
    throw new Error('Email address is already associated with an existing appointment');
  }
  if (!formData.clientCategory) {
    throw new Error('Please select a client category.');
  }
  if (!appointmentDate) {
    throw new Error('Please select an appointment date.');
  }
  if (!appointmentSlot) {
    throw new Error('Please select an appointment time slot.');
  }
  const appointmentDateObj = parseDateKey(appointmentDate);
  if (isBlockedDate(appointmentDateObj)) {
    throw new Error('The selected date is blocked.');
  }
  if (!TIME_SLOTS.map(normalizeSlot).includes(appointmentSlot)) {
    throw new Error('Invalid appointment time slot.');
  }

  const requestedDocumentsText = capacity.getRequestedDocumentsText(requestedDocuments);
  const fullName = `${formData.lastName || ''}, ${formData.firstName || ''} ${formData.middleName || ''}`
    .replace(/\s+/g, ' ')
    .trim();

  const newId = store.generateId();

  // Re-check capacity AND write the row inside the same lock, so two
  // simultaneous submissions for the last remaining slot can't both win.
  const record = await store.addAppointmentAtomic((existingAppointments) => {
    const dateRows = existingAppointments.filter((r) => r.dateKey === appointmentDate);
    const check = capacity.doCapacityCheckAgainstRows(dateRows, appointmentSlot);
    if (!check.canBook) {
      throw new Error(check.message);
    }
    return {
      id: newId,
      timestamp: new Date().toISOString(),
      dateKey: appointmentDate,
      slot: appointmentSlot,
      fullName,
      email: formData.emailAddress || '',
      department: formData.department || '',
      major: formData.Major || '',
      clientCategory: formData.clientCategory || '',
      requestedDocuments: requestedDocumentsText,
      status: 'booked',
      // queueNumber/verificationCode filled in below, placeholders for now
      queueNumber: '',
      verificationCode: '',
      bookedBy: formData.bookedBy || 'client'
    };
  });

  const queueNumber = await queue.generateQueueNumber(formData.clientCategory, appointmentDate, appointmentSlot);
  const verificationCode = queue.generateVerificationCode(
    Object.assign({}, formData, { appointmentDate }),
    queueNumber
  );

  await store.updateAppointmentById(record.id, { queueNumber, verificationCode });

  const enrichedFormData = Object.assign({}, formData, {
    appointmentDate,
    appointmentSlot,
    queueNumber,
    verificationCode
  });

  let gatePassPdf;
  try {
    gatePassPdf = await generateGatePassPdf(enrichedFormData, requestedDocumentsText, queueNumber, verificationCode);
  } catch (pdfErr) {
    console.error('Gate pass PDF generation failed:', pdfErr);
    return {
      success: true,
      appointment: record,
      message:
        'Appointment saved, but the gate pass PDF could not be generated, so no confirmation email was sent. ' +
        'Please contact the registrar with your verification code: ' +
        verificationCode
    };
  }

  try {
    await sendConfirmationEmail(enrichedFormData, requestedDocumentsText, gatePassPdf);
  } catch (emailErr) {
    console.error('Email sending failed:', emailErr);
    return {
      success: true,
      appointment: record,
      message:
        'Appointment saved, but the confirmation email could not be sent. Please contact the registrar with your verification code: ' +
        verificationCode
    };
  }

  return {
    success: true,
    appointment: record,
    message: 'Request submitted successfully and appointment slot reserved.'
  };
}

module.exports = { createAppointment };
