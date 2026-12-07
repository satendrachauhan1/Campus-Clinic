const test = require('node:test');
const assert = require('node:assert/strict');
const DoctorProfile = require('../src/models/DoctorProfile');
const { buildAppointmentEmail, buildDoctorAppointmentEmail } = require('../src/utils/sendEmail');
const staffTitles = require('../src/utils/staffTitles');

test('doctor profiles support the clinic staff title options and default to Dr.', () => {
  const titlePath = DoctorProfile.schema.path('title');
  assert.deepEqual(titlePath.enumValues, staffTitles);
  assert.equal(titlePath.defaultValue, 'Dr.');
});

test('appointment emails use the selected staff title', () => {
  const studentEmail = buildAppointmentEmail({
    studentName: 'Student',
    doctorTitle: 'Nurse',
    doctorName: 'Puja Chauhan',
    specialization: 'General Physician',
    roomNumber: 'Room 1',
    date: '2026-12-04',
    timeSlot: '07:00 AM - 08:00 AM',
    status: 'Pending',
    heading: 'Appointment',
    intro: 'Appointment requested',
  });
  const staffEmail = buildDoctorAppointmentEmail({
    doctorTitle: 'Miss',
    doctorName: 'Puja Chauhan',
    studentName: 'Student',
    studentEmail: 'student@example.test',
    specialization: 'General Physician',
    roomNumber: 'Room 1',
    date: '2026-12-04',
    timeSlot: '07:00 AM - 08:00 AM',
    reason: 'Consultation',
  });

  assert.match(studentEmail, /Nurse Puja Chauhan/);
  assert.match(staffEmail, /Hi Miss Puja Chauhan/);
});
