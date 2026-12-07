const Clinic = require('../models/Clinic');

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const syncPublicClinicContact = async () => {
  const clinicName = process.env.PUBLIC_CLINIC_NAME?.trim();
  if (!clinicName) return;

  const clinic = await Clinic.findOne({ name: new RegExp(`^${escapeRegExp(clinicName)}$`, 'i') });
  if (!clinic) {
    console.warn('Configured public clinic contact could not find its clinic record.');
    return;
  }

  let changed = false;
  for (const [field, envName] of [
    ['address', 'PUBLIC_CLINIC_ADDRESS'],
    ['phone', 'PUBLIC_CLINIC_PHONE'],
    ['whatsapp', 'PUBLIC_CLINIC_WHATSAPP'],
    ['email', 'PUBLIC_CLINIC_EMAIL'],
  ]) {
    const configuredValue = process.env[envName]?.trim();
    if (configuredValue && !clinic[field]) {
      clinic[field] = configuredValue;
      changed = true;
    }
  }

  if (changed) {
    await clinic.save();
    console.log('Configured public clinic contact details were added.');
  }
};

module.exports = syncPublicClinicContact;
