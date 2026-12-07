const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
  title: { type: String, default: 'Clinic notice', trim: true, maxlength: 100 },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  type: { type: String, enum: ['Notice', 'Closure', 'Health event'], default: 'Notice' },
  startsAt: { type: Date, default: Date.now },
  endsAt: { type: Date, default: null },
  isActive: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = mongoose.model('ClinicAnnouncement', announcementSchema, 'clinicannouncements');
