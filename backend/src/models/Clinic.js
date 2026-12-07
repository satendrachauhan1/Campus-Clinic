const mongoose = require('mongoose');
const clinicSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  location: { type: String, default: '', trim: true },
  address: { type: String, default: '', trim: true },
  phone: { type: String, default: '', trim: true },
  whatsapp: { type: String, default: '', trim: true },
  email: { type: String, default: '', trim: true, lowercase: true },
  hours: { type: String, default: '', trim: true },
  businessHours: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
module.exports = mongoose.model('Clinic', clinicSchema);
