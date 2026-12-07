const mongoose = require('mongoose');
const resourceReservationSchema = new mongoose.Schema({
  resource: { type: mongoose.Schema.Types.ObjectId, ref: 'ClinicResource', required: true },
  appointmentDate: { type: String, required: true },
  timeSlot: { type: String, required: true },
  unitNumber: { type: Number, required: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
}, { timestamps: true });
resourceReservationSchema.index({ resource: 1, appointmentDate: 1, timeSlot: 1, unitNumber: 1 }, { unique: true });
resourceReservationSchema.index({ appointment: 1 });
module.exports = mongoose.model('ResourceReservation', resourceReservationSchema);
