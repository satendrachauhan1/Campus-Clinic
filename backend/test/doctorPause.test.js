const test = require('node:test');
const assert = require('node:assert/strict');
const isDoctorPausedForDate = require('../src/utils/isDoctorPausedForDate');
const { getClinicDate } = require('../src/utils/clinicTime');

test('doctor pause applies only to the current clinic date', () => {
  const today = getClinicDate();
  const tomorrow = new Date(`${today}T00:00:00.000Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowString = tomorrow.toISOString().slice(0, 10);

  assert.equal(isDoctorPausedForDate({ isPausedToday: true, pauseDate: today }, today), true);
  assert.equal(isDoctorPausedForDate({ isPausedToday: true, pauseDate: today }, tomorrowString), false);
  assert.equal(isDoctorPausedForDate({ isPausedToday: false, pauseDate: today }, today), false);
  assert.equal(isDoctorPausedForDate({ isPausedToday: true, pauseDate: null }, today), true);
});
