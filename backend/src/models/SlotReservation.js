const mongoose = require('mongoose');
const schema = new mongoose.Schema({ doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'DoctorProfile', required: true }, appointmentDate: { type: String, required: true }, timeSlot: { type: String, required: true }, appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true } }, { timestamps: true });
schema.index({ doctor: 1, appointmentDate: 1, timeSlot: 1 }, { unique: true });
module.exports = mongoose.model('SlotReservation', schema);
