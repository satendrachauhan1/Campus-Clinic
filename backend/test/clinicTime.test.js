const test = require('node:test');
const assert = require('node:assert/strict');
const { getClinicDate, isSlotInPast, isValidClinicDate } = require('../src/utils/clinicTime');

const now = new Date('2026-12-03T09:07:00.000Z');
const timeZone = 'Asia/Kolkata';

test('uses the clinic timezone when determining today', () => {
  assert.equal(getClinicDate(now, timeZone), '2026-12-03');
});

test('marks slots that have started today as past', () => {
  assert.equal(isSlotInPast('2026-12-03', '07:00 AM - 08:00 AM', now, timeZone), true);
  assert.equal(isSlotInPast('2026-12-03', '12:00 PM - 01:00 PM', now, timeZone), true);
  assert.equal(isSlotInPast('2026-12-03', '03:00 PM - 04:00 PM', now, timeZone), false);
});

test('does not mark future-day slots as past and rejects previous-day slots', () => {
  assert.equal(isSlotInPast('2026-12-02', '03:00 PM - 04:00 PM', now, timeZone), true);
  assert.equal(isSlotInPast('2026-12-04', '07:00 AM - 08:00 AM', now, timeZone), false);
});

test('treats invalid dates and times as unavailable', () => {
  assert.equal(isValidClinicDate('2026-02-30'), false);
  assert.equal(isValidClinicDate('2026-99-99'), false);
  assert.equal(isSlotInPast('2026-12-03', 'not a time slot', now, timeZone), true);
});
