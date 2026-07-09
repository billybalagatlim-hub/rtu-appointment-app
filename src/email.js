const nodemailer = require('nodemailer');
const { formatDateLong } = require('./dateUtils');

function getTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    },
    // Fail fast (10s) instead of hanging for minutes on a blocked network,
    // so errors show up quickly in the terminal / booking response.
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
}

async function sendConfirmationEmail(formData, requestedDocsText, pdfAttachment) {
  const recipient = formData.emailAddress;
  if (!recipient) return;

  const subject = 'Appointment Confirmation - SRAU Registrar';
  const formattedAppointmentDate = formatDateLong(formData.appointmentDate);

  const htmlBody = `
    <p>Good day,</p>
    <p>Thank you for scheduling an appointment with the Student Records and Admission Unit – Registrar.</p>
    <p>Your appointment has been successfully recorded.</p>
    <p><b>Appointment Details:</b><br>
    Date: ${formattedAppointmentDate}<br>
    Time: ${formData.appointmentSlot}<br>
    Queue Number: ${formData.queueNumber}<br>
    Verification Code: ${formData.verificationCode}<br>
    Client Category: ${formData.clientCategory || ''}</p>
    <p><b>Requested Documents:</b><br>
    ${requestedDocsText}</p>
    <p>Please arrive on time. Kindly bring ballpen, all necessary supporting documents and a valid identification card.</p>
    <p style="color:red; margin:0;">
    <b>IMPORTANT NOTICE:</b><br>
    Failure to appear on your scheduled appointment date and time shall automatically forfeit your appointment slot.
    Clients who fail to attend their appointment are required to book a new appointment schedule through the appointment system.
    </p>
    <p>Your gate pass slip is attached to this email. Present it upon arrival.</p>
    <p>Thank you!</p>
    <br>
    <p><em>This is a system-generated confirmation. No reply is required.</em></p>
    <br>
    <p><b>Student Records and Admission Unit – Registrar</b><br>
    Rizal Technological University</p>
  `;

  const transporter = getTransporter();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: recipient,
    subject,
    html: htmlBody,
    attachments: [
      {
        filename: pdfAttachment.filename,
        content: pdfAttachment.buffer,
        contentType: 'application/pdf'
      }
    ]
  });
}

// Called once at server startup so config/network problems show up in the
// terminal immediately, instead of only when the first real booking is submitted.
async function verifyTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(
      '[email] SMTP is not configured yet (.env is missing SMTP_HOST/SMTP_USER/SMTP_PASS). ' +
        'Confirmation emails will fail until this is set.'
    );
    return false;
  }
  try {
    const transporter = getTransporter();
    await transporter.verify();
    console.log('[email] SMTP connection verified — confirmation emails should send correctly.');
    return true;
  } catch (err) {
    console.error('[email] SMTP verification FAILED:', err.message);
    console.error(
      '[email] Confirmation emails will not send until this is fixed. ' +
        'Common causes: wrong SMTP_HOST/PORT, wrong SMTP_USER/PASS (use an app password, not your normal password), ' +
        'or your network is blocking outbound SMTP ports (try port 587 with SMTP_SECURE=false, or a different network).'
    );
    return false;
  }
}

module.exports = { sendConfirmationEmail, verifyTransporter };
