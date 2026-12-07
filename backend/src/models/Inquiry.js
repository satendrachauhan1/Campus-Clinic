const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  role: { type: String, required: true, enum: ['Student', 'Doctor', 'Clinic staff', 'Other'] },
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', default: null },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  reply: { type: String, trim: true, maxlength: 2000, default: '' },
  repliedAt: { type: Date, default: null },
  status: { type: String, enum: ['Open', 'Resolved'], default: 'Open' },
}, { timestamps: true });

inquirySchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Inquiry', inquirySchema, 'contactinquiries');
