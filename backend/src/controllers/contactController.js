const ContactInquiry = require('../models/ContactInquiry');
const Clinic = require('../models/Clinic');
const Notification = require('../models/Notification');
const User = require('../models/User');
const mongoose = require('mongoose');
const writeAuditLog = require('../utils/writeAuditLog');
const { sendEmail } = require('../utils/sendEmail');

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

const createContactInquiry = async (req, res, next) => {
  try {
    const { name, email, role, message, clinicId } = req.body;
    const allowedRoles = ['Student', 'Doctor', 'Clinic staff', 'Other'];
    if (!name?.trim() || !email?.trim() || !allowedRoles.includes(role) || !message?.trim()) {
      res.status(400);
      throw new Error('Enter your name, email, role, and message');
    }
    let clinic = null;
    if (clinicId) {
      if (!mongoose.Types.ObjectId.isValid(clinicId)) {
        res.status(400);
        throw new Error('Choose a valid clinic location');
      }
      clinic = await Clinic.findOne({ _id: clinicId, isActive: true }).select('name location address email').lean();
      if (!clinic) {
        res.status(400);
        throw new Error('The selected clinic is not available');
      }
    } else {
      const activeClinics = await Clinic.find({ isActive: true }).sort({ name: 1 }).select('name location address email').lean();
      if (activeClinics.length > 1) {
        res.status(400);
        throw new Error('Choose which clinic your message is for');
      }
      clinic = activeClinics[0] || null;
    }
    const inquiry = await ContactInquiry.create({
      name: name.trim().slice(0, 120),
      email: email.trim().toLowerCase().slice(0, 254),
      role,
      clinic: clinic?._id || null,
      message: message.trim().slice(0, 2000),
      status: 'Open',
    });
    try {
      const admins = await User.find({ role: 'admin', isActive: true }).select('_id').lean();
      if (admins.length) {
        await Notification.insertMany(admins.map((admin) => ({
          user: admin._id,
          title: 'New contact inquiry',
          message: `${clinic ? `${clinic.name} · ` : ''}${inquiry.name} (${inquiry.role}): ${inquiry.message.slice(0, 180)}`,
          link: `/admin/dashboard?inquiry=${inquiry._id}`,
        })));
      }
    } catch (error) {
      console.error('Admin inquiry notification failed:', error.message);
    }
    const notified = await sendEmail({
      to: clinic?.email || process.env.ADMIN_EMAIL || process.env.EMAIL_USER || 'satendrachauhan0270@gmail.com',
      subject: `${clinic?.name || 'Campus Clinic'} inquiry from ${inquiry.name}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#14283d"><h2 style="color:#0d9488">New ${escapeHtml(inquiry.role)} inquiry for ${escapeHtml(clinic?.name || 'Campus Clinic')}</h2><p><strong>Name:</strong> ${escapeHtml(inquiry.name)}</p><p><strong>Email:</strong> ${escapeHtml(inquiry.email)}</p><p style="white-space:pre-wrap"><strong>Message:</strong><br>${escapeHtml(inquiry.message)}</p><p style="color:#64748b">Submitted through ${escapeHtml(clinic?.name || 'Campus Clinic')} contact page.</p></div>`,
    });
    res.status(201).json({ success: true, message: notified ? 'Your inquiry was sent to the clinic team.' : 'Your inquiry was saved for the clinic team. Email delivery is not configured right now.', notified, inquiryId: inquiry._id });
  } catch (error) { next(error); }
};

const getContactInquiries = async (req, res, next) => {
  try {
    const status = req.query.status === 'New' ? { $in: ['Open', 'New'] } : req.query.status === 'Reviewed' ? { $in: ['Resolved', 'Reviewed'] } : undefined;
    const inquiries = await ContactInquiry.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(200).lean();
    const legacyInquiries = inquiries.map((inquiry) => ({ ...inquiry, status: inquiry.status === 'Resolved' || inquiry.status === 'Reviewed' ? 'Reviewed' : 'New' }));
    res.set('Cache-Control', 'no-store').json({ success: true, inquiries: legacyInquiries });
  } catch (error) { next(error); }
};

const updateContactInquiry = async (req, res, next) => {
  try {
    const status = req.body.status === 'Reviewed' || req.body.status === 'Resolved' ? 'Resolved' : req.body.status === 'New' || req.body.status === 'Open' ? 'Open' : '';
    if (!status) {
      res.status(400);
      throw new Error('Choose Open or Resolved status');
    }
    const inquiry = await ContactInquiry.findByIdAndUpdate(req.params.id, { status }, { new: true, runValidators: true });
    if (!inquiry) { res.status(404); throw new Error('Contact inquiry not found'); }
    await writeAuditLog(req, { action: 'contact.inquiry_reviewed', entityType: 'Inquiry', entityId: inquiry._id, summary: `Contact inquiry marked ${status.toLowerCase()}` });
    res.set('Cache-Control', 'no-store').json({ success: true, inquiry: { ...inquiry.toObject(), status: status === 'Resolved' ? 'Reviewed' : 'New' } });
  } catch (error) { next(error); }
};

module.exports = { createContactInquiry, getContactInquiries, updateContactInquiry };
