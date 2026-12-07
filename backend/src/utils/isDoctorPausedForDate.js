const { getClinicDate } = require('./clinicTime');

const isDoctorPausedForDate = (doctor, date) =>
  Boolean(
    doctor.isPausedToday &&
    date === getClinicDate() &&
    (!doctor.pauseDate || doctor.pauseDate === date)
  );

module.exports = isDoctorPausedForDate;
