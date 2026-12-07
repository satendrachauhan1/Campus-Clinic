const mongoose = require('mongoose');

const clinicClosureSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', default: null },
  date: { type: String, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 240 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

clinicClosureSchema.index({ clinic: 1, date: 1 }, { unique: true });
module.exports = mongoose.model('ClinicClosure', clinicClosureSchema);
