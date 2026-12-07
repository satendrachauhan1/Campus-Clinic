const Inquiry = require('../models/Inquiry');
const Clinic = require('../models/Clinic');
const Notification = require('../models/Notification');
const writeAuditLog = require('../utils/writeAuditLog');
const { emailConfigured, sendEmail } = require('../utils/sendEmail');

const normalizeStatus = (status) => {
  if (status === 'New') return 'Open';
  if (status === 'Reviewed') return 'Resolved';
  return status;
};

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]));

const getInquiries = async (req, res, next) => {
  try {
    const [inquiries, clinics] = await Promise.all([
      Inquiry.find().populate('clinic', 'name location address').sort({ createdAt: -1 }).limit(200).lean(),
      Clinic.find({ isActive: true }).select('name location address').sort({ name: 1 }).lean(),
    ]);
    const singleClinic = clinics.length === 1 ? clinics[0] : null;
    const normalized = inquiries.map((inquiry) => ({ ...inquiry, clinic: inquiry.clinic || singleClinic, status: normalizeStatus(inquiry.status) }));
    res.set('Cache-Control', 'no-store').json({ success: true, inquiries: normalized });
  } catch (error) { next(error); }
};

const resolveInquiry = async (req, res, next) => {
  try {
    const reply = typeof req.body.reply === 'string' ? req.body.reply.trim() : '';
    if (!reply || reply.length > 2000) {
      res.status(400);
      throw new Error('Enter a reply of no more than 2000 characters');
    }
    if (!emailConfigured()) {
      res.status(503);
      throw new Error('Email is not configured, so the reply could not be sent.');
    }
    const inquiry = await Inquiry.findById(req.params.id).populate('clinic', 'name location address');
    if (!inquiry) { res.status(404); throw new Error('Inquiry not found'); }
    const clinicName = inquiry.clinic?.name || 'Campus Clinic';
    const sent = await sendEmail({
      to: inquiry.email,
      subject: `Re: ${clinicName} inquiry`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#14283d"><h2 style="color:#0d9488">${escapeHtml(clinicName)} reply</h2><p>Hi ${escapeHtml(inquiry.name)},</p><p style="white-space:pre-wrap">${escapeHtml(reply)}</p><hr><p style="color:#64748b"><strong>Your message:</strong><br>${escapeHtml(inquiry.message)}</p></div>`,
    });
    if (!sent) {
      res.status(502);
      throw new Error('The reply email could not be sent. Please try again.');
    }
    inquiry.reply = reply;
    inquiry.repliedAt = new Date();
    inquiry.status = 'Resolved';
    await inquiry.save();
    try {
      await Notification.updateMany(
        { title: 'New contact inquiry', link: `/admin/dashboard?inquiry=${inquiry._id}`, readAt: null },
        { $set: { readAt: new Date() } }
      );
    } catch (error) {
      console.error('Inquiry notification read-state update failed:', error.message);
    }
    await writeAuditLog(req, {
      action: 'contact.inquiry_replied',
      entityType: 'Inquiry',
      entityId: inquiry._id,
      summary: `Contact inquiry replied to and resolved: ${inquiry.name}`,
    });
    res.set('Cache-Control', 'no-store').json({ success: true, inquiry: inquiry.toObject() });
  } catch (error) { next(error); }
};

module.exports = { getInquiries, resolveInquiry };
