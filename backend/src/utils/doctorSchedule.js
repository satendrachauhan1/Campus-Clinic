const normalizeTimeSlots = require('./normalizeTimeSlots');

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const weekdayForDate = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

function normalizeWeeklySchedule(schedule, availableDays = [], legacySlots = []) {
  const byDay = new Map();
  if (Array.isArray(schedule)) {
    for (const entry of schedule) {
      if (!DAYS_OF_WEEK.includes(entry?.day)) continue;
      byDay.set(entry.day, normalizeTimeSlots(entry.timeSlots || []));
    }
  }
  for (const day of availableDays) {
    if (DAYS_OF_WEEK.includes(day) && !byDay.has(day)) byDay.set(day, normalizeTimeSlots(legacySlots));
  }
  return DAYS_OF_WEEK.filter((day) => byDay.has(day)).map((day) => ({ day, timeSlots: byDay.get(day) }));
}

function getSlotsForDay(profile, day) {
  const entry = profile?.weeklySchedule?.find((item) => item.day === day);
  if (entry) return entry.timeSlots || [];
  return profile?.availableDays?.includes(day) ? (profile?.timeSlots || []) : [];
}

function scheduleForDate(profile, date) {
  return getSlotsForDay(profile, weekdayForDate(date));
}

module.exports = { DAYS_OF_WEEK, weekdayForDate, normalizeWeeklySchedule, getSlotsForDay, scheduleForDate };
