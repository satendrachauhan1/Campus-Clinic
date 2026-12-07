const ClinicAnnouncement = require('../models/ClinicAnnouncement');
const writeAuditLog = require('../utils/writeAuditLog');
const { getPagination, paginationMeta } = require('../utils/pagination');

const getActiveAnnouncements = async (req, res, next) => {
  try {
    const now = new Date();
    const announcements = await ClinicAnnouncement.find({
      isActive: true,
      startsAt: { $lte: now },
      $or: [{ endsAt: null }, { endsAt: { $gte: now } }],
    }).select('-createdBy').sort({ startsAt: -1, createdAt: -1 }).limit(5).lean();
    res.set('Cache-Control', 'no-store').json({ success: true, announcements });
  } catch (error) { next(error); }
};

const createDashboardAnnouncement = async (req, res, next) => {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 1000) {
      res.status(400);
      throw new Error('Enter an announcement message of 1,000 characters or fewer');
    }
    if (req.body.isActive !== undefined && typeof req.body.isActive !== 'boolean') {
      res.status(400);
      throw new Error('isActive must be true or false');
    }
    const announcement = await ClinicAnnouncement.create({
      title: typeof req.body.title === 'string' && req.body.title.trim() ? req.body.title.trim().slice(0, 100) : 'Clinic notice',
      message,
      isActive: req.body.isActive !== false,
      createdBy: req.user._id,
    });
    await writeAuditLog(req, {
      action: 'announcement.created',
      entityType: 'ClinicAnnouncement',
      entityId: announcement._id,
      summary: 'Live clinic announcement published',
    });
    res.status(201).json({ success: true, announcement });
  } catch (error) { next(error); }
};

const getPublicAnnouncements = async (req, res, next) => {
  try {
    const now = new Date();
    const announcements = await ClinicAnnouncement.find({
      isActive: true,
      startsAt: { $lte: now },
      $or: [{ endsAt: null }, { endsAt: { $gte: now } }],
    }).select('-createdBy').sort({ startsAt: -1 }).limit(6).lean();
    res.set('Cache-Control', 'no-store').json({ success: true, announcements });
  } catch (error) { next(error); }
};

const getAdminAnnouncements = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const total = await ClinicAnnouncement.countDocuments();
    const announcements = await ClinicAnnouncement.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean();
    res.set('Cache-Control', 'no-store').json({ success: true, announcements, pagination: paginationMeta(total, page, limit) });
  } catch (error) { next(error); }
};

const saveAnnouncement = async (req, res, next) => {
  try {
    const { title, message, type = 'Notice', endsAt } = req.body;
    if (!title?.trim() || !message?.trim()) { res.status(400); throw new Error('A title and announcement message are required'); }
    if (!['Notice', 'Closure', 'Health event'].includes(type)) { res.status(400); throw new Error('Choose a valid announcement type'); }
    const expiration = endsAt ? new Date(`${endsAt}T23:59:59.999`) : null;
    if (endsAt && Number.isNaN(expiration.getTime())) { res.status(400); throw new Error('Choose a valid expiration date'); }
    if (expiration && expiration < new Date()) { res.status(400); throw new Error('Expiration date must be today or later'); }

    const announcement = await ClinicAnnouncement.create({ title: title.trim(), message: message.trim(), type, endsAt: expiration, createdBy: req.user._id });
    await writeAuditLog(req, { action: 'announcement.created', entityType: 'ClinicAnnouncement', entityId: announcement._id, summary: `Clinic announcement created: ${announcement.title}` });
    res.status(201).json({ success: true, announcement });
  } catch (error) { next(error); }
};

const updateAnnouncement = async (req, res, next) => {
  try {
    const announcement = await ClinicAnnouncement.findById(req.params.id);
    if (!announcement) { res.status(404); throw new Error('Announcement not found'); }
    const { title, message, type, endsAt, isActive } = req.body;
    if (title !== undefined) announcement.title = String(title).trim();
    if (message !== undefined) announcement.message = String(message).trim();
    if (type !== undefined) announcement.type = type;
    if (isActive !== undefined) announcement.isActive = Boolean(isActive);
    if (endsAt !== undefined) announcement.endsAt = endsAt ? new Date(`${endsAt}T23:59:59.999`) : null;
    if (!announcement.title || !announcement.message) { res.status(400); throw new Error('A title and announcement message are required'); }
    if (!['Notice', 'Closure', 'Health event'].includes(announcement.type)) { res.status(400); throw new Error('Choose a valid announcement type'); }
    if (announcement.endsAt && Number.isNaN(announcement.endsAt.getTime())) { res.status(400); throw new Error('Choose a valid expiration date'); }
    await announcement.save();
    await writeAuditLog(req, { action: 'announcement.updated', entityType: 'ClinicAnnouncement', entityId: announcement._id, summary: `Clinic announcement updated: ${announcement.title}` });
    res.set('Cache-Control', 'no-store').json({ success: true, announcement });
  } catch (error) { next(error); }
};

const deleteAnnouncement = async (req, res, next) => {
  try {
    const announcement = await ClinicAnnouncement.findByIdAndDelete(req.params.id);
    if (!announcement) { res.status(404); throw new Error('Announcement not found'); }
    await writeAuditLog(req, { action: 'announcement.deleted', entityType: 'ClinicAnnouncement', entityId: announcement._id, summary: `Clinic announcement deleted: ${announcement.title}` });
    res.json({ success: true, message: 'Announcement removed' });
  } catch (error) { next(error); }
};

module.exports = { getPublicAnnouncements, getActiveAnnouncements, createDashboardAnnouncement, getAdminAnnouncements, saveAnnouncement, updateAnnouncement, deleteAnnouncement };
