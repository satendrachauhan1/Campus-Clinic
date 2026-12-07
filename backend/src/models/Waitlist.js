const mongoose = require('mongoose');

const waitlistSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'DoctorProfile', required: true },
  appointmentDate: { type: String, required: true },
  timeSlot: { type: String, required: true },
  reason: { type: String, default: '', trim: true },
  notifiedAt: { type: Date, default: null },
}, { timestamps: true });

waitlistSchema.index({ doctor: 1, appointmentDate: 1, timeSlot: 1, createdAt: 1 });
waitlistSchema.index({ student: 1, doctor: 1, appointmentDate: 1, timeSlot: 1 }, { unique: true });

module.exports = mongoose.model('Waitlist', waitlistSchema);
