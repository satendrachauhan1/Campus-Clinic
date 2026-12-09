const test = require('node:test');
const assert = require('node:assert/strict');
const Clinic = require('../src/models/Clinic');
const migrateLegacyClinic = require('../src/utils/migrateLegacyClinic');

test('renames the legacy clinic and removes its old contact details', async (t) => {
  const originalFind = Clinic.find;
  const originalFindOne = Clinic.findOne;
  const legacyClinic = {
    isActive: true,
    save: async () => {},
  };
  t.after(() => {
    Clinic.find = originalFind;
    Clinic.findOne = originalFindOne;
  });
  Clinic.find = async () => [legacyClinic];
  Clinic.findOne = async () => null;

  assert.equal(await migrateLegacyClinic(), 1);
  assert.equal(legacyClinic.name, 'Atria Institute of Technology Campus Clinic');
  assert.equal(legacyClinic.location, 'Anand Nagar, Hebbal, Bengaluru');
  assert.equal(legacyClinic.address, 'Atria Institute of Technology, Anand Nagar, Hebbal, Bengaluru, Karnataka 560024');
  assert.equal(legacyClinic.phone, '');
  assert.equal(legacyClinic.whatsapp, '');
  assert.equal(legacyClinic.email, '');
  assert.equal(legacyClinic.isActive, true);
});

test('deactivates the legacy record when an Atria clinic already exists', async (t) => {
  const originalFind = Clinic.find;
  const originalFindOne = Clinic.findOne;
  const legacyClinic = {
    isActive: true,
    save: async () => {},
  };
  t.after(() => {
    Clinic.find = originalFind;
    Clinic.findOne = originalFindOne;
  });
  Clinic.find = async () => [legacyClinic];
  Clinic.findOne = async () => ({ _id: 'existing-atria' });

  assert.equal(await migrateLegacyClinic(), 1);
  assert.equal(legacyClinic.name, 'Atria Institute of Technology Campus Clinic');
  assert.equal(legacyClinic.isActive, false);
});
