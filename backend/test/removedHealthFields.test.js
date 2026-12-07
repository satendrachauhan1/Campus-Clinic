const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../src/models/User');
const Appointment = require('../src/models/Appointment');

test('legacy health details are excluded from user and appointment JSON', () => {
  const user = User.hydrate({
    _id: '507f1f77bcf86cd799439011',
    name: 'Student',
    allergies: 'Legacy allergy',
    currentMedications: 'Legacy medication',
    medicalConditions: 'Legacy condition',
    accessibilityNeeds: 'Legacy accommodation',
    preferredLanguage: 'Legacy language',
    privacyConsent: true,
    privacyConsentAt: new Date(),
  });
  const appointment = Appointment.hydrate({
    _id: '507f1f77bcf86cd799439012',
    reason: 'Consultation',
    accessibilityNeeds: 'Legacy accommodation',
    preferredLanguage: 'Legacy language',
    medicalDisclosureConsent: true,
  });

  const serializedUser = JSON.parse(JSON.stringify(user));
  const serializedAppointment = JSON.parse(JSON.stringify(appointment));

  for (const field of ['allergies', 'currentMedications', 'medicalConditions', 'accessibilityNeeds', 'preferredLanguage', 'privacyConsent', 'privacyConsentAt']) {
    assert.equal(Object.hasOwn(serializedUser, field), false);
  }
  for (const field of ['accessibilityNeeds', 'preferredLanguage', 'medicalDisclosureConsent']) {
    assert.equal(Object.hasOwn(serializedAppointment, field), false);
  }
});
