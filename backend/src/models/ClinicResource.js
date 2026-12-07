const mongoose = require('mongoose');

const clinicResourceSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', default: null },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  kind: { type: String, enum: ['Room', 'Equipment', 'Supply'], required: true },
  quantity: { type: Number, min: 0, default: 1 },
  lowStockThreshold: { type: Number, min: 0, default: 0 },
  unit: { type: String, default: 'unit', trim: true, maxlength: 40 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

clinicResourceSchema.index({ clinic: 1, kind: 1, name: 1 });
module.exports = mongoose.model('ClinicResource', clinicResourceSchema);
