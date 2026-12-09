const Clinic = require('../models/Clinic');

const ATRIA_CLINIC = {
  name: 'Atria Institute of Technology Campus Clinic',
  location: 'Anand Nagar, Hebbal, Bengaluru',
  address: 'Atria Institute of Technology, Anand Nagar, Hebbal, Bengaluru, Karnataka 560024',
};

const migrateLegacyClinic = async () => {
  const legacyClinics = await Clinic.find({ name: /^Pooja Clinic$/i });
  if (!legacyClinics.length) {
    const atriaClinic = await Clinic.findOne({ name: /^Atria Institute of Technology/i });
    if (!atriaClinic) await Clinic.create(ATRIA_CLINIC);
    return 0;
  }

  const existingAtriaClinic = await Clinic.findOne({ name: new RegExp(`^${ATRIA_CLINIC.name}$`, 'i') });
  const activeClinicIndex = existingAtriaClinic ? -1 : legacyClinics.findIndex((clinic) => clinic.isActive);
  for (const [index, clinic] of legacyClinics.entries()) {
    Object.assign(clinic, ATRIA_CLINIC, {
      phone: '',
      whatsapp: '',
      email: '',
      hours: '',
      businessHours: {},
      isActive: index === activeClinicIndex,
    });
    await clinic.save();
  }

  return legacyClinics.length;
};

module.exports = migrateLegacyClinic;
