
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

const gmailApiConfigured = () => Boolean(
  process.env.GMAIL_CLIENT_ID?.trim() &&
  process.env.GMAIL_CLIENT_SECRET?.trim() &&
  process.env.GMAIL_REFRESH_TOKEN?.trim() &&
  (process.env.GMAIL_SENDER_EMAIL || process.env.SMTP_USER)?.trim()
);

// Prefer Gmail API automatically when its credentials are present. This avoids
// silently falling back to SMTP on hosts (such as Render Free) that block SMTP.
const emailProvider = () => {
  const configuredProvider = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (configuredProvider) return configuredProvider;
  return gmailApiConfigured() ? 'gmail-api' : 'smtp';
};

const emailConfigured = () => {
  if (process.env.EMAIL_ENABLED?.trim().toLowerCase() !== 'true') return false;
  if (emailProvider() === 'gmail-api') return gmailApiConfigured();
  return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
};

let gmailAccessToken;
let gmailAccessTokenExpiresAt = 0;

const getGmailAccessToken = async () => {
  if (gmailAccessToken && Date.now() < gmailAccessTokenExpiresAt - 60_000) return gmailAccessToken;

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GMAIL_CLIENT_ID,
      client_secret: process.env.GMAIL_CLIENT_SECRET,
      refresh_token: process.env.GMAIL_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const tokenData = await response.json().catch(() => ({}));
  if (!response.ok || !tokenData.access_token) {
    throw new Error(`Google OAuth token request failed (${response.status}): ${tokenData.error_description || tokenData.error || 'No access token returned'}`);
  }

  gmailAccessToken = tokenData.access_token;
  gmailAccessTokenExpiresAt = Date.now() + Number(tokenData.expires_in || 3600) * 1000;
  return gmailAccessToken;
};

const sendViaGmailApi = async ({ to, subject, html }) => {
  const sender = process.env.GMAIL_SENDER_EMAIL || process.env.SMTP_USER;
  const from = process.env.EMAIL_FROM || `"Campus Clinic Appointments" <${sender}>`;
  const safeHeader = (value) => String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
  const mimeMessage = [
    `From: ${safeHeader(from)}`,
    `To: ${safeHeader(to)}`,
    `Subject: ${safeHeader(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(String(html ?? ''), 'utf8').toString('base64'),
  ].join('\r\n');
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await getGmailAccessToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: Buffer.from(mimeMessage, 'utf8').toString('base64url') }),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.id) {
    throw new Error(`Gmail API send failed (${response.status}): ${result.error?.message || 'No message ID returned'}`);
  }
  return result.id;
};

const verifyEmailTransport = async () => {
  if (!emailConfigured()) return false;
  try {
    if (emailProvider() === 'gmail-api') {
      await getGmailAccessToken();
      console.info('Gmail API OAuth connection verified.');
      return true;
    }
    await transporter.verify();
    console.info('SMTP connection verified.');
    return true;
  } catch (error) {
    console.error(`${emailProvider()} connection verification failed:`, error.code || error.message);
    return false;
  }
};

const getEmailConfigurationStatus = () => ({
  enabled: process.env.EMAIL_ENABLED?.trim().toLowerCase() === 'true',
  provider: emailProvider(),
  configured: emailConfigured(),
});

const sendEmail = async ({ to, subject, html }) => {
  try {
    if (!emailConfigured()) {
      console.warn(
        `Email skipped for ${to || 'unknown recipient'}: email delivery is disabled or its provider is not configured.`
      );
      return false;
    }

    const messageId = emailProvider() === 'gmail-api'
      ? await sendViaGmailApi({ to, subject, html })
      : (await transporter.sendMail({
        from: process.env.EMAIL_FROM || `"Campus Clinic Appointments" <${process.env.SMTP_USER}>`,
        to,
        subject,
        html,
      })).messageId;

    console.log(`Email sent via ${emailProvider()}: ${messageId}`);
    return true;
  } catch (error) {
    console.error(`Email delivery failed via ${emailProvider()}:`, error.message);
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
  getEmailConfigurationStatus,
  verifyEmailTransport,
  buildAppointmentEmail,
  buildDoctorAppointmentEmail,
};
