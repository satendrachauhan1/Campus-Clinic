const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  normalizedName: { type: String, required: true, unique: true, index: true },
  firstAdded: { type: Number, default: null },
  section: { type: String, default: '' },
  sections: { type: String, default: '' },
  indications: { type: String, default: '' },
  dosageForms: { type: String, default: '' },
  atcCodes: { type: String, default: '' },
  combinedWith: { type: String, default: '' },
  cancer: { type: Boolean, default: false },
  biological: { type: Boolean, default: false },
  url: { type: String, default: '' },
  price: { type: Number, default: null, min: 0 },
  priceCurrency: { type: String, default: 'INR' },
  source: { type: String, default: 'WHO eEML via AIDb adaptation' },
  sourceUrl: { type: String, default: 'https://aidb.si/d/essential-medicines' },
  attribution: { type: String, default: 'WHO electronic Essential Medicines List (eEML), World Health Organization. CC BY 3.0 IGO. Adapted by AIDb; WHO is not responsible for this adaptation and does not endorse it.' },
  lastSyncedAt: { type: Date, default: null },
}, { timestamps: true });

medicineSchema.index({ name: 'text', section: 'text', sections: 'text', indications: 'text', dosageForms: 'text', atcCodes: 'text' });

module.exports = mongoose.model('Medicine', medicineSchema);
