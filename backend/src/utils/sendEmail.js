
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS?.replace(/\s/g, ''),
  },
});

const emailConfigured = () =>
  process.env.EMAIL_ENABLED === 'true' &&
  Boolean(
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  );

const verifyEmailTransport = async () => {
  if (!emailConfigured()) return false;
  try {
    await transporter.verify();
    console.info('SMTP connection verified.');
    return true;
  } catch (error) {
    console.error('SMTP connection verification failed:', error.code || error.message);
    return false;
  }
};

const sendEmail = async ({ to, subject, html }) => {
  try {
    if (!emailConfigured()) {
      console.warn(
        `Email skipped for ${to || 'unknown recipient'}: SMTP email is not configured or disabled.`
      );
      return false;
    }

    const info = await transporter.sendMail({
      from:
        process.env.EMAIL_FROM ||
        `"Campus Clinic Appointments" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });

    console.log(`Email sent to ${to}: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error(`Email delivery failed to ${to}:`, error.message);
    return false;
  }
};

// Prevent HTML injection in email content.
const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character]));

// Student appointment email.
const buildAppointmentEmail = ({
  studentName,
  doctorTitle = 'Dr.',
  doctorName,
  specialization,
  roomNumber,
  date,
  timeSlot,
  status,
  heading,
  intro,
}) => `
  <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
    <div style="background-color: #0d9488; color: #ffffff; padding: 18px 24px;">
      <h2 style="margin: 0; font-size: 20px;">Campus Clinic Health Services</h2>
    </div>
    <div style="padding: 24px; color: #0f172a; line-height: 1.6;">
      <h3 style="margin-top: 0; color: #0f766e;">${escapeHtml(heading)}</h3>
      <p>Hi <strong>${escapeHtml(studentName)}</strong>,</p>
      <p>${escapeHtml(intro)}</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin: 18px 0;">
        <p style="margin: 4px 0;"><strong>Clinician:</strong> ${escapeHtml(doctorTitle)} ${escapeHtml(doctorName)} (${escapeHtml(specialization)})</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${escapeHtml(date)}</p>
        <p style="margin: 4px 0;"><strong>Time Slot:</strong> ${escapeHtml(timeSlot)}</p>
        <p style="margin: 4px 0;"><strong>Clinic Room:</strong> ${escapeHtml(roomNumber)}</p>
        <p style="margin: 4px 0;"><strong>Status:</strong> ${escapeHtml(status)}</p>
      </div>
      <p style="font-size: 13px; color: #64748b; margin-bottom: 0;">
        Please arrive 5-10 minutes prior to your scheduled time slot with your Student ID.
      </p>
    </div>
  </div>
`;

// Doctor appointment notification email.
const buildDoctorAppointmentEmail = ({
  doctorTitle = 'Dr.',
  doctorName,
  studentName,
  studentEmail,
  specialization,
  roomNumber,
  date,
  timeSlot,
  reason,
}) => `
  <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
    <div style="background-color: #0d9488; color: #ffffff; padding: 18px 24px;">
      <h2 style="margin: 0; font-size: 20px;">Campus Clinic Health Services</h2>
    </div>
    <div style="padding: 24px; color: #0f172a; line-height: 1.6;">
      <h3 style="margin-top: 0; color: #0f766e;">New Appointment Request</h3>
      <p>Hi ${escapeHtml(doctorTitle)} ${escapeHtml(doctorName)},</p>
      <p>A student has requested an appointment. Please sign in to review and respond to the request.</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin: 18px 0;">
        <p style="margin: 4px 0;"><strong>Student:</strong> ${escapeHtml(studentName)}</p>
        <p style="margin: 4px 0;"><strong>Student Email:</strong> ${escapeHtml(studentEmail)}</p>
        <p style="margin: 4px 0;"><strong>Specialization:</strong> ${escapeHtml(specialization)}</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${escapeHtml(date)}</p>
        <p style="margin: 4px 0;"><strong>Time Slot:</strong> ${escapeHtml(timeSlot)}</p>
        <p style="margin: 4px 0;"><strong>Clinic Room:</strong> ${escapeHtml(roomNumber)}</p>
        <p style="margin: 4px 0;"><strong>Reason for Visit:</strong> ${escapeHtml(reason)}</p>
      </div>
    </div>
  </div>
`;

module.exports = {
  sendEmail,
  emailConfigured,
  verifyEmailTransport,
  buildAppointmentEmail,
  buildDoctorAppointmentEmail,
};
