import { useState, useEffect } from 'react';
import { Clock, X, Calendar } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import FeedbackDialog from '../../components/FeedbackDialog';
import FormDisclosure from '../../components/FormDisclosure';

const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const ONE_HOUR_SLOTS = Array.from({ length: 13 }, (_, index) => {
  const start = new Date(2000, 0, 1, 7 + index);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const format = (date) => date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${format(start)} - ${format(end)}`;
});

export default function AvailabilitySettings() {
  const [availableDays, setAvailableDays] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]);
  const [roomNumber, setRoomNumber] = useState('');
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [newUnavailableDate, setNewUnavailableDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const { data } = await axiosInstance.get('/doctors/me');
        setAvailableDays(data.profile.availableDays || []);
        setTimeSlots(data.profile.timeSlots || []);
        setRoomNumber(data.profile.roomNumber || '');
        setUnavailableDates(data.profile.unavailableDates || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const toggleDay = (day) => {
    setAvailableDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const addSlot = (range) => {
    if (range && !timeSlots.includes(range)) setTimeSlots([...timeSlots, range].sort((a, b) => a.localeCompare(b)));
  };

  const handleRemoveSlot = (slotToRemove) => {
    setTimeSlots(timeSlots.filter((s) => s !== slotToRemove));
  };

  const addUnavailableDate = () => { if (newUnavailableDate && !unavailableDates.includes(newUnavailableDate)) setUnavailableDates([...unavailableDates, newUnavailableDate].sort()); setNewUnavailableDate(''); };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await axiosInstance.put('/doctors/availability', {
        availableDays,
        timeSlots,
        roomNumber,
        unavailableDates,
      });
      setMessage('');
      setDialog({ open: true, type: 'success', title: 'Availability saved', message: 'Your clinic days and time slots have been updated.' });
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Could not save availability', message: err.response?.data?.message || 'Failed to update schedule.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p style={{ color: 'var(--text-muted)' }}>Loading your schedule...</p>;

  return (
    <div>
      <div className="page-header">
        <h1>Manage Clinic Availability</h1>
        <p>Configure your working days, consultation slots, and clinic room.</p>
      </div>

      {message && (
        <div className="availability-status-message" style={{ background: '#dcfce7', color: '#15803d', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem' }}>
          {message}
        </div>
      )}

      <FormDisclosure label="Edit clinic availability">
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '720px' }}>
        <div className="card">
          <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem' }}>
            Consultation Room Number
          </label>
          <input
            type="text"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            required
            style={{ width: '100%', maxWidth: '280px', padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border)' }}
          />
        </div>

        <div className="card"><h3 style={{ marginBottom: 10 }}>Leave and clinic holidays</h3><p style={{ color: 'var(--text-muted)', marginBottom: 10 }}>These dates will not accept appointment bookings.</p><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input type="date" value={newUnavailableDate} onChange={(e) => setNewUnavailableDate(e.target.value)} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 8 }}/><button type="button" className="btn btn-outline" onClick={addUnavailableDate}>Add date</button></div><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>{unavailableDates.map((date) => <span key={date} className="availability-unavailable-date" style={{ padding: '6px 10px', borderRadius: 8, background: '#fff1f2', color: '#be123c' }}>{date} <button type="button" aria-label={`Remove ${date}`} onClick={() => setUnavailableDates(unavailableDates.filter((d) => d !== date))} style={{ border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer' }}>×</button></span>)}</div></div>

        <div className="card">
          <h3 style={{ marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calendar size={18} color="#0d9488" /> Available Days
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            {DAYS_OF_WEEK.map((day) => {
              const active = availableDays.includes(day);
              return (
                <button
                  type="button"
                  key={day}
                  className={`availability-day-button${active ? ' active' : ''}`}
                  onClick={() => toggleDay(day)}
                  style={{
                    padding: '0.5rem 0.95rem',
                    borderRadius: '8px',
                    border: active ? '2px solid var(--primary)' : '1px solid var(--border)',
                    background: active ? 'var(--primary-light)' : '#ffffff',
                    color: active ? 'var(--primary-dark)' : 'var(--text-muted)',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock size={18} color="#0d9488" /> Choose appointment slots
          </h3>

          <select aria-label="Choose appointment slots" value="" onChange={(e) => addSlot(e.target.value)} style={{ width: '100%', maxWidth: 360, marginBottom: '1rem', padding: '0.65rem', borderRadius: 8, border: '1px solid var(--border)' }}><option value="" disabled>Choose appointment slots</option>{ONE_HOUR_SLOTS.map((slot) => <option key={slot} value={slot} disabled={timeSlots.includes(slot)}>{slot}</option>)}</select>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            {timeSlots.map((slot) => (
              <span
                key={slot}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 0.8rem',
                  borderRadius: '999px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border)',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                }}
              >
                {slot}
                <X
                  size={14}
                  style={{ cursor: 'pointer', color: 'var(--danger)' }}
                  onClick={() => handleRemoveSlot(slot)}
                />
              </span>
            ))}
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
          {saving ? 'Saving Schedule...' : 'Save Availability'}
        </button>
      </form>
      </FormDisclosure>
      <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))} />
    </div>
  );
}
