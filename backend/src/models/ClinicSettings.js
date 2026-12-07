const mongoose = require('mongoose');
const clinicSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'global', unique: true },
  appointmentRetentionDays: { type: Number, min: 0, default: 0 },
}, { timestamps: true });
module.exports = mongoose.model('ClinicSettings', clinicSettingsSchema);
