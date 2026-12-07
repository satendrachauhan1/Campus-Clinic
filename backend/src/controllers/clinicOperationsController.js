const Clinic = require('../models/Clinic');
const ClinicClosure = require('../models/ClinicClosure');
const ClinicResource = require('../models/ClinicResource');
const DoctorProfile = require('../models/DoctorProfile');
const Appointment = require('../models/Appointment');
const SlotReservation = require('../models/SlotReservation');
const Notification = require('../models/Notification');
const ClinicSettings = require('../models/ClinicSettings');
const ResourceReservation = require('../models/ResourceReservation');
const writeAuditLog = require('../utils/writeAuditLog');
const { getClinicDate } = require('../utils/clinicTime');

const getResources = async (req, res, next) => {
  try {
    const resources = await ClinicResource.find({ isActive: true }).populate('clinic', 'name').sort({ kind: 1, name: 1 }).lean();
    res.set('Cache-Control', 'no-store').json({ success: true, resources });
  } catch (error) { next(error); }
};

const createResource = async (req, res, next) => {
  try {
    const { name, kind, quantity = 1, lowStockThreshold = 0, unit = 'unit', clinicId = null } = req.body;
    if (!name?.trim() || !['Room', 'Equipment', 'Supply'].includes(kind) || !Number.isInteger(Number(quantity)) || Number(quantity) < 0) {
      res.status(400); throw new Error('Enter a resource name, valid category, and non-negative whole-number quantity.');
    }
    if (clinicId && !await Clinic.exists({ _id: clinicId, isActive: true })) { res.status(404); throw new Error('Clinic not found'); }
    const resource = await ClinicResource.create({ name: name.trim(), kind, quantity: Number(quantity), lowStockThreshold: Number(lowStockThreshold) || 0, unit, clinic: clinicId });
    await writeAuditLog(req, { action: 'clinic_resource.created', entityType: 'ClinicResource', entityId: resource._id, summary: `${kind} added: ${resource.name}` });
    res.status(201).json({ success: true, resource });
  } catch (error) { next(error); }
};

const adjustResource = async (req, res, next) => {
  try {
    const { quantity, lowStockThreshold, unit } = req.body;
    const resource = await ClinicResource.findById(req.params.id);
    if (!resource) { res.status(404); throw new Error('Clinic resource not found'); }
    if (quantity !== undefined) {
      if (!Number.isInteger(Number(quantity)) || Number(quantity) < 0) { res.status(400); throw new Error('Quantity must be a non-negative whole number'); }
      resource.quantity = Number(quantity);
    }
    if (lowStockThreshold !== undefined) resource.lowStockThreshold = Math.max(0, Number(lowStockThreshold) || 0);
    if (unit !== undefined) resource.unit = String(unit).trim().slice(0, 40);
    await resource.save();
    await writeAuditLog(req, { action: 'clinic_resource.updated', entityType: 'ClinicResource', entityId: resource._id, summary: `Inventory updated: ${resource.name} (${resource.quantity} ${resource.unit})` });
    res.json({ success: true, resource });
  } catch (error) { next(error); }
};

const deleteResource = async (req, res, next) => {
  try {
    const resource = await ClinicResource.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!resource) { res.status(404); throw new Error('Clinic resource not found'); }
    await writeAuditLog(req, { action: 'clinic_resource.archived', entityType: 'ClinicResource', entityId: resource._id, summary: `Resource archived: ${resource.name}` });
    res.json({ success: true });
  } catch (error) { next(error); }
};

const getClosures = async (req, res, next) => {
  try {
    const closures = await ClinicClosure.find({ date: { $gte: getClinicDate() } }).populate('clinic', 'name').sort({ date: 1 }).lean();
    res.set('Cache-Control', 'no-store').json({ success: true, closures });
  } catch (error) { next(error); }
};

const createClosure = async (req, res, next) => {
  try {
    const { date, reason, clinicId = null } = req.body;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || date < getClinicDate() || !reason?.trim()) {
      res.status(400); throw new Error('Choose today or a future date and enter a closure reason.');
    }
    const clinic = clinicId ? await Clinic.findById(clinicId) : null;
    if (clinicId && !clinic) { res.status(404); throw new Error('Clinic not found'); }
    const closure = await ClinicClosure.create({ date, reason: reason.trim(), clinic: clinicId || null, createdBy: req.user._id });
    const doctorIds = await DoctorProfile.find(clinicId ? { clinic: clinicId } : {}).distinct('_id');
    const appointments = await Appointment.find({ doctor: { $in: doctorIds }, appointmentDate: date, status: { $in: ['Pending', 'Approved'] } }).select('_id student doctor timeSlot');
    for (const appointment of appointments) {
      appointment.status = 'Cancelled';
      await appointment.save();
      await Promise.all([SlotReservation.deleteOne({ appointment: appointment._id }), ResourceReservation.deleteMany({ appointment: appointment._id })]);
      if (appointment.student) await Notification.create({ user: appointment.student, title: 'Clinic closure — appointment cancelled', message: `Your appointment on ${date} was cancelled because ${clinic?.name || 'the campus clinic'} is closed (${reason.trim()}). Please book another time.`, link: '/student/history' });
      const doctor = await DoctorProfile.findById(appointment.doctor).select('user');
      if (doctor?.user) await Notification.create({ user: doctor.user, title: 'Clinic closure — appointment cancelled', message: `An appointment on ${date} at ${appointment.timeSlot} was cancelled because the clinic is closed.`, link: '/doctor/appointments' });
    }
    await writeAuditLog(req, { action: 'clinic.closed', entityType: 'ClinicClosure', entityId: closure._id, summary: `${clinic?.name || 'All clinics'} closed on ${date}: ${reason}` });
    res.status(201).json({ success: true, closure, cancelledAppointments: appointments.length });
  } catch (error) { next(error); }
};

const deleteClosure = async (req, res, next) => {
  try {
    const closure = await ClinicClosure.findByIdAndDelete(req.params.id);
    if (!closure) { res.status(404); throw new Error('Closure not found'); }
    await writeAuditLog(req, { action: 'clinic.closure_removed', entityType: 'ClinicClosure', entityId: closure._id, summary: `Closure removed for ${closure.date}` });
    res.json({ success: true });
  } catch (error) { next(error); }
};

const getRetentionSettings = async (req, res, next) => {
  try {
    const settings = await ClinicSettings.findOne({ key: 'global' }).lean();
    const days = settings?.appointmentRetentionDays || 0;
    const overdueRecords = days ? await Appointment.countDocuments({ createdAt: { $lte: new Date(Date.now() - days * 86400000) } }) : 0;
    res.set('Cache-Control', 'no-store').json({ success: true, appointmentRetentionDays: days, overdueRecords, automaticDeletion: false });
  } catch (error) { next(error); }
};

const setRetentionSettings = async (req, res, next) => {
  try {
    const days = Number(req.body.appointmentRetentionDays);
    if (!Number.isInteger(days) || days < 0 || days > 36500) { res.status(400); throw new Error('Retention must be 0 (no expiry) or a whole number up to 36,500 days'); }
    await ClinicSettings.findOneAndUpdate({ key: 'global' }, { appointmentRetentionDays: days }, { upsert: true, new: true, setDefaultsOnInsert: true });
    const appointments = await Appointment.find().select('_id createdAt').lean();
    if (days === 0) await Appointment.updateMany({}, { $set: { retentionUntil: null } });
    else if (appointments.length) {
      await Appointment.bulkWrite(appointments.map((item) => ({
        updateOne: {
          filter: { _id: item._id },
          update: { $set: { retentionUntil: new Date(item.createdAt.getTime() + days * 86400000) } },
        },
      })));
    }
    await writeAuditLog(req, { action: 'retention.policy_updated', entityType: 'ClinicSettings', summary: `Appointment data retention set to ${days || 'no expiry'} days` });
    res.json({ success: true, appointmentRetentionDays: days, automaticDeletion: false });
  } catch (error) { next(error); }
};

module.exports = { getResources, createResource, adjustResource, deleteResource, getClosures, createClosure, deleteClosure, getRetentionSettings, setRetentionSettings };
