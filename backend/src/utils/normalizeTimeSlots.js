const toMinutes = (value) => {
  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') hour += 12;
  return hour * 60 + Number(match[2]);
};

const formatTime = (minutes) => {
  const hour24 = Math.floor(minutes / 60) % 24;
  const hour12 = hour24 % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')} ${hour24 >= 12 ? 'PM' : 'AM'}`;
};

const normalizeTimeSlots = (slots = []) => {
  if (!slots.length || slots.every((slot) => String(slot).includes(' - '))) return slots;
  const ranges = slots.filter((slot) => String(slot).includes(' - '));
  const starts = slots.map(toMinutes).filter((value) => value !== null);
  const converted = [...new Set(starts.map((start) => {
    const hourStart = Math.floor(start / 60) * 60;
    return `${formatTime(hourStart)} - ${formatTime(hourStart + 60)}`;
  }))];
  return [...new Set([...ranges, ...converted])].sort((a, b) => toMinutes(a.split(' - ')[0]) - toMinutes(b.split(' - ')[0]));
};

module.exports = normalizeTimeSlots;
