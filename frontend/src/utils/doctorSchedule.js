export const weekdayForDate = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

export const isDoctorAvailableOnDate = (doctor, date) => Boolean(
  doctor && date && doctor.availableDays?.includes(weekdayForDate(date)) && !doctor.unavailableDates?.includes(date)
);

export const getDoctorSlotsForDate = (doctor, date) => {
  if (!isDoctorAvailableOnDate(doctor, date)) return [];
  const day = weekdayForDate(date);
  const entry = doctor.weeklySchedule?.find((item) => item.day === day);
  if (entry) return entry.timeSlots || [];
  if (doctor.weeklySchedule?.length) return [];
  return doctor.timeSlots || [];
};

export const findNextAvailableDate = (startDate, doctor) => {
  if (!startDate || !doctor?.availableDays?.length) return '';
  const date = new Date(`${startDate}T12:00:00Z`);
  for (let offset = 0; offset < 370; offset += 1) {
    const candidate = new Date(date);
    candidate.setUTCDate(candidate.getUTCDate() + offset);
    const iso = candidate.toISOString().slice(0, 10);
    if (isDoctorAvailableOnDate(doctor, iso)) return iso;
  }
  return '';
};

export const getWeekdayAvailability = (doctors = []) => [...new Set(doctors.flatMap((doctor) => doctor.availableDays || []))];

export const getDatesUnavailableForAllDoctors = (doctors = []) => {
  const candidates = [...new Set(doctors.flatMap((doctor) => doctor.unavailableDates || []))];
  return candidates.filter((date) => !doctors.some((doctor) => isDoctorAvailableOnDate(doctor, date)));
};
