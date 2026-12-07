const DEFAULT_CLINIC_TIME_ZONE = 'Asia/Kolkata';

const getClinicTimeZone = () => process.env.CLINIC_TIME_ZONE || DEFAULT_CLINIC_TIME_ZONE;

const getClinicClock = (now = new Date(), timeZone = getClinicTimeZone()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
  };
};

const isValidClinicDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return false;
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date;
};

const isSlotInPast = (date, timeSlot, now = new Date(), timeZone = getClinicTimeZone()) => {
  if (!isValidClinicDate(date)) return true;

  const start = String(timeSlot || '').match(/^(\d{1,2}):(\d{2})\s*(AM|PM)\s*-/i);
  if (!start) return true;

  const hour = Number(start[1]);
  const minute = Number(start[2]);
  if (hour < 1 || hour > 12 || minute > 59) return true;

  let slotMinutes = (hour % 12) * 60 + minute;
  if (start[3].toUpperCase() === 'PM') slotMinutes += 12 * 60;

  const clinicClock = getClinicClock(now, timeZone);
  if (date < clinicClock.date) return true;
  if (date > clinicClock.date) return false;
  return slotMinutes <= clinicClock.minutes;
};

const getClinicDate = (now = new Date(), timeZone = getClinicTimeZone()) =>
  getClinicClock(now, timeZone).date;

module.exports = { getClinicDate, getClinicTimeZone, isSlotInPast, isValidClinicDate };
