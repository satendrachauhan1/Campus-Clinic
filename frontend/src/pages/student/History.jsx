import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { CalendarCheck, CheckCircle2, Download, ShieldCheck } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import FeedbackDialog from '../../components/FeedbackDialog';
import FormDisclosure from '../../components/FormDisclosure';
import { getStaffDisplayName } from '../../utils/staffTitle';
import formatInstructionDateTime from '../../utils/formatInstructionDateTime';
import DoctorDatePicker from '../../components/DoctorDatePicker';
import { findNextAvailableDate, getDoctorSlotsForDate } from '../../utils/doctorSchedule';

export default function History() {
  const location = useLocation();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rescheduleId, setRescheduleId] = useState(null);
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const [waitlist, setWaitlist] = useState([]);
  const [queueByAppointment, setQueueByAppointment] = useState({});
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });
  const [bookingEmailNotice, setBookingEmailNotice] = useState('');

  const todayStr = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const upcomingAppointmentsCount = appointments.filter((appointment) => ['Pending', 'Approved'].includes(appointment.status) && appointment.appointmentDate >= todayStr).length;
  const completedAppointmentsCount = appointments.filter((appointment) => appointment.status === 'Completed').length;

  const fetchHistory = async () => {
    try {
      const { data } = await axiosInstance.get('/appointments/my');
      setAppointments(data.appointments);
      const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const checkedIn = data.appointments.filter((apt) => apt.checkedInAt && apt.appointmentDate === today && ['Pending', 'Approved'].includes(apt.status));
      const queuePairs = await Promise.all(checkedIn.map(async (apt) => { try { const result = await axiosInstance.get(`/appointments/${apt._id}/queue`); return [apt._id, result.data.queue]; } catch { return [apt._id, null]; } }));
      setQueueByAppointment(Object.fromEntries(queuePairs.filter(([, value]) => value)));
      const waiting = await axiosInstance.get('/appointments/waitlist/my');
      setWaitlist(waiting.data.entries);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
    const timer = setInterval(fetchHistory, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const notifications = location.state?.bookingEmailNotifications;
    if (!notifications) return;
    if (!notifications.configured) setBookingEmailNotice('Appointment booked. Email notifications are not configured on the clinic server.');
    else if (!notifications.doctorEmailAvailable) setBookingEmailNotice('Appointment booked. Email notifications are being sent, but the doctor account has no email address.');
    else setBookingEmailNotice('Appointment booked. Email notifications are being sent in the background.');
    window.history.replaceState({}, document.title);
  }, [location.state]);

  useEffect(() => {
    if (!bookingEmailNotice) return undefined;
    const timer = window.setTimeout(() => setBookingEmailNotice(''), 1000);
    return () => window.clearTimeout(timer);
  }, [bookingEmailNotice]);

  const bookingToast = bookingEmailNotice && (
    <div className="history-booking-toast" role="status" aria-live="polite" aria-atomic="true">
      {bookingEmailNotice}
    </div>
  );

  const handleCancel = async (id) => {
    setDialog({ open: true, type: 'confirm', title: 'Cancel appointment?', message: 'Are you sure you want to cancel this appointment?' });
    setPendingCancelId(id);
  };

  const [pendingCancelId, setPendingCancelId] = useState(null);
  const confirmCancel = async () => {
    const id = pendingCancelId;
    setDialog((current) => ({ ...current, open: false }));
    setPendingCancelId(null);
    if (!id) return;
    try {
      await axiosInstance.put(`/appointments/${id}/cancel`);
      setDialog({ open: true, type: 'success', title: 'Appointment cancelled', message: 'Your appointment has been cancelled.' });
      fetchHistory();
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Cancellation failed', message: err.response?.data?.message || 'Failed to cancel.' });
    }
  };

  const handleRescheduleSubmit = async (e, id) => {
    e.preventDefault();
    try {
      await axiosInstance.put(`/appointments/${id}/reschedule`, {
        appointmentDate: newDate,
        timeSlot: newSlot,
      });
      setRescheduleId(null);
      setDialog({ open: true, type: 'success', title: 'Appointment rescheduled', message: 'Your new time is saved and is pending doctor confirmation.' });
      fetchHistory();
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Reschedule failed', message: err.response?.data?.message || 'Reschedule failed.' });
    }
  };

  const addToCalendar = (apt) => {
    const [hourMinute, meridiem] = apt.timeSlot.split(' ');
    let [hour, minute] = hourMinute.split(':').map(Number);
    if (meridiem === 'PM' && hour !== 12) hour += 12;
    if (meridiem === 'AM' && hour === 12) hour = 0;
    const start = `${apt.appointmentDate.replaceAll('-', '')}T${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}00`;
    const endDate = new Date(`${apt.appointmentDate}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`);
    endDate.setMinutes(endDate.getMinutes() + (Number(apt.durationMinutes) || 30));
    const end = `${endDate.getFullYear()}${String(endDate.getMonth() + 1).padStart(2, '0')}${String(endDate.getDate()).padStart(2, '0')}T${String(endDate.getHours()).padStart(2, '0')}${String(endDate.getMinutes()).padStart(2, '0')}00`;
    const escape = (text) => String(text || '').replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
    const event = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Campus Clinic//Appointments//EN\nBEGIN:VEVENT\nDTSTART:${start}\nDTEND:${end}\nSUMMARY:${escape(`Campus Clinic appointment with ${getStaffDisplayName(apt.doctor)}`)}\nLOCATION:${escape(apt.doctor?.roomNumber)}\nDESCRIPTION:${escape(`Status: ${apt.status}`)}\nEND:VEVENT\nEND:VCALENDAR`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([event], { type: 'text/calendar;charset=utf-8' }));
    link.download = 'campus-clinic-appointment.ics'; link.click(); URL.revokeObjectURL(link.href);
  };

  const downloadVisitSummary = (apt) => {
    const esc = (value) => String(value || 'Not recorded').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const record = apt.visitRecord || {};
    const referral = apt.referral || {};
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Campus Clinic Visit Summary</title><style>body{font:16px Arial,sans-serif;color:#0f172a;max-width:760px;margin:40px auto;padding:24px}header{border-bottom:3px solid #0d9488;padding-bottom:16px;margin-bottom:24px}h1{color:#0f766e}section{border:1px solid #cbd5e1;border-radius:12px;padding:18px;margin:16px 0}dt{font-weight:bold;margin-top:12px}dd{margin:4px 0;color:#334155}.muted{color:#64748b}@media print{body{margin:0}}</style></head><body><header><h1>Campus Clinic</h1><p class="muted">Visit summary · generated ${esc(new Date().toLocaleDateString())}</p></header><section><h2>Appointment</h2><dl><dt>Clinician</dt><dd>${esc(getStaffDisplayName(apt.doctor))}</dd><dt>Specialty</dt><dd>${esc(apt.doctor?.specialization)}</dd><dt>Date and time</dt><dd>${esc(apt.appointmentDate)} · ${esc(apt.timeSlot)}</dd><dt>Type</dt><dd>${esc(apt.appointmentType)} · ${esc(apt.durationMinutes)} min</dd><dt>Clinic room</dt><dd>${esc(apt.doctor?.roomNumber)}</dd><dt>Status</dt><dd>${esc(apt.status)}</dd><dt>Reason for visit</dt><dd>${esc(apt.reason)}</dd></dl></section><section><h2>Visit record</h2><dl><dt>Vitals</dt><dd>BP ${esc(record.bloodPressure)} · Pulse ${esc(record.pulse)} · Temperature ${esc(record.temperature)}</dd><dt>Assessment</dt><dd>${esc(record.assessment)}</dd><dt>Treatment</dt><dd>${esc(record.treatment)}</dd><dt>Prescription</dt><dd>${esc(record.prescription)}</dd></dl></section><section><h2>Clinician notes</h2><p>${esc(apt.doctorNotes)}</p></section><section><h2>Follow-up instructions</h2><p>${esc(apt.followUpNotes)}</p></section><section><h2>Referral</h2><p>${esc(referral.destination)} · ${esc(referral.status)} · ${esc(referral.followUpDate)}</p><p>${esc(referral.reason)}</p></section><p class="muted">Keep this document private. Contact the clinic if you have questions about your visit.</p></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = `clinic-visit-${apt.appointmentDate}.html`; link.click(); URL.revokeObjectURL(url);
  };

  const checkIn = async (id) => {
    try {
      const { data } = await axiosInstance.put(`/appointments/${id}/check-in`);
      setDialog({ open: true, type: 'success', title: 'You’re checked in', message: `Queue position: ${data.queue.position}. Estimated wait: about ${data.queue.estimatedWaitMinutes} minutes.` });
      fetchHistory();
    }
    catch (err) { setDialog({ open: true, type: 'error', title: 'Check-in failed', message: err.response?.data?.message || 'Check-in failed.' }); }
  };

  const leaveWaitlist = async (id) => { try { await axiosInstance.delete(`/appointments/waitlist/${id}`); setWaitlist((items) => items.filter((item) => item._id !== id)); setDialog({ open: true, type: 'success', title: 'Waitlist updated', message: 'You have been removed from this waitlist.' }); } catch (err) { setDialog({ open: true, type: 'error', title: 'Could not leave waitlist', message: err.response?.data?.message || 'Please try again.' }); } };
  const exportHistory = () => { const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`; const rows = [['Clinician','Specialty','Date','Time','Status'], ...appointments.map((a) => [getStaffDisplayName(a.doctor), a.doctor?.specialization, a.appointmentDate, a.timeSlot, a.status])]; const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'my-clinic-visit-history.csv'; link.click(); URL.revokeObjectURL(url); };

  if (loading) return <>{bookingToast}<p style={{ color: 'var(--text-muted)' }}>Loading your appointments...</p></>;

  return (
    <div>
      <div className="page-header history-page-header">
        <div className="history-hero-top">
          <div className="history-hero-copy"><div className="history-hero-heading"><span className="history-hero-icon"><CalendarCheck size={23}/></span><div><span className="history-eyebrow">VISIT OVERVIEW</span><h1>My Appointments</h1><p>Your clinic visits, follow-ups, and care history in one place.</p></div></div></div>
          <div className="history-hero-actions"><span className="history-private-label"><ShieldCheck size={15}/> Private to your account</span><button type="button" className="btn btn-outline history-export-button" onClick={exportHistory} disabled={!appointments.length}><Download size={16}/>Export history</button></div>
        </div>
        <div className="history-overview-stats" aria-label="Appointment overview">
          <div><span className="history-stat-icon total"><CalendarCheck size={16}/></span><span><strong>{appointments.length}</strong><small>Total visits</small></span></div>
          <div><span className="history-stat-icon upcoming"><CalendarCheck size={16}/></span><span><strong>{upcomingAppointmentsCount}</strong><small>Upcoming</small></span></div>
          <div><span className="history-stat-icon completed"><CheckCircle2 size={16}/></span><span><strong>{completedAppointmentsCount}</strong><small>Completed</small></span></div>
        </div>
      </div>

      {bookingToast}

      <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))} onConfirm={confirmCancel} confirmLabel="Cancel appointment" />

      {waitlist.length > 0 && <section className="card history-waitlist-card"><div className="history-waitlist-heading"><div><span className="history-section-eyebrow">SLOT ALERTS</span><h2>Waitlist</h2><p>We’ll let you know when an earlier slot opens.</p></div><span className="history-waitlist-count">{waitlist.length} {waitlist.length === 1 ? 'request' : 'requests'}</span></div>{waitlist.map((entry) => <article className="history-waitlist-item" key={entry._id}><div><strong>{getStaffDisplayName(entry.doctor)}</strong><span>{entry.appointmentDate} · {entry.timeSlot}</span><small>{entry.notifiedAt ? 'A slot opened — check availability to book it.' : 'Waiting for an opening'}</small></div><button type="button" className="btn btn-outline" onClick={() => leaveWaitlist(entry._id)}>Leave waitlist</button></article>)}</section>}

      {appointments.length === 0 ? (
        <div className="card">
          <p style={{ color: 'var(--text-muted)' }}>You have not booked any appointments yet.</p>
        </div>
      ) : (
        <div className="appointment-history-list">
          {appointments.map((apt) => {
            const canModify = apt.status === 'Pending' || apt.status === 'Approved';
            return (
              <div key={apt._id} className={`card appointment-history-item history-status-${apt.status.toLowerCase()}`}>
                <div className="history-appointment-layout">
                  <div className="history-appointment-main">
                    <div className="history-appointment-doctor">
                      {getStaffDisplayName(apt.doctor)} — <span style={{ color: 'var(--primary)' }}>{apt.doctor?.specialization}</span>
                    </div>
                    <div className="history-appointment-meta">
                      <strong>Date:</strong> {apt.appointmentDate} • <strong>Slot:</strong> {apt.timeSlot} • <strong>Type:</strong> {apt.appointmentType || 'Consultation'} ({apt.durationMinutes || 30} min) • <strong>Room:</strong> {apt.doctor?.roomNumber}
                    </div>
                    {apt.triagePriority && apt.triagePriority !== 'Routine' && <div role="status" style={{ marginTop: 6, color: apt.triagePriority === 'Urgent' ? 'var(--danger)' : 'var(--warning)', fontWeight: 700 }}>Clinic triage: {apt.triagePriority}</div>}
                    {queueByAppointment[apt._id] && <div role="status" style={{ marginTop: 8, color: 'var(--primary-dark)', fontWeight: 600 }}>Checked in · Queue position {queueByAppointment[apt._id].position} · estimated wait {queueByAppointment[apt._id].estimatedWaitMinutes} min</div>}
                    <div style={{ fontSize: '0.9rem', marginTop: '0.4rem' }}>
                      <strong>Reason:</strong> {apt.reason}
                    </div>
                    {apt.doctorNotes && (
                      <div style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', background: '#f0fdfa', borderRadius: '6px', fontSize: '0.88rem' }}>
                        <strong>Doctor Notes:</strong> {apt.doctorNotes}
                      </div>
                    )}
                    {apt.followUpInstructionHistory?.length ? (
                      <div className="history-follow-up-list">
                        <strong>Follow-up instructions from your clinician</strong>
                        {[...apt.followUpInstructionHistory].reverse().map((instruction, index) => {
                          const sentAt = instruction.sentAt ? new Date(instruction.sentAt) : null;
                          const hasValidSentAt = sentAt && !Number.isNaN(sentAt.getTime());
                          return (
                            <article key={instruction._id || `${apt._id}-${index}`}>
                              <time dateTime={hasValidSentAt ? sentAt.toISOString() : undefined}>
                                {hasValidSentAt ? formatInstructionDateTime(sentAt) : 'Sent time unavailable'}
                              </time>
                              {instruction.title && <h4>{instruction.title}</h4>}
                              <p>{instruction.message}</p>
                            </article>
                          );
                        })}
                      </div>
                    ) : apt.followUpNotes ? (
                      <div style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', background: '#eff6ff', borderRadius: '6px', fontSize: '0.88rem' }}>
                        <strong>Follow-up:</strong> {apt.followUpNotes}
                      </div>
                    ) : null}
                    {apt.visitRecord && Object.values(apt.visitRecord.toObject?.() || apt.visitRecord).some(Boolean) && <div style={{ marginTop: 8, padding: '0.65rem .75rem', background: '#f8fafc', border: '1px solid var(--border)', borderRadius: 8, fontSize: '.86rem' }}><strong>Visit record</strong><div style={{ marginTop: 4 }}>BP {apt.visitRecord.bloodPressure || '—'} · Pulse {apt.visitRecord.pulse || '—'} · Temperature {apt.visitRecord.temperature || '—'}</div>{apt.visitRecord.assessment && <div>Assessment: {apt.visitRecord.assessment}</div>}{apt.visitRecord.treatment && <div>Treatment: {apt.visitRecord.treatment}</div>}{apt.visitRecord.prescription && <div>Prescription: {apt.visitRecord.prescription}</div>}</div>}
                    {apt.referral?.status && apt.referral.status !== 'Not referred' && <div style={{ marginTop: 8, padding: '0.65rem .75rem', background: '#eff6ff', borderRadius: 8, fontSize: '.86rem' }}><strong>Referral:</strong> {apt.referral.destination || 'Specialist'} · {apt.referral.status}{apt.referral.followUpDate ? ` · Follow-up ${apt.referral.followUpDate}` : ''}{apt.referral.reason && <div>{apt.referral.reason}</div>}</div>}
                    {apt.status === 'Completed' && <FeedbackForm appointment={apt} onSaved={(updated) => {
                      setAppointments((current) => current.map((item) => item._id === updated._id ? updated : item));
                    }} onConflict={fetchHistory} />}
                    {apt.checkedInAt && <div role="status" style={{ color: 'var(--success)', marginTop: 6 }}>Checked in at {new Date(apt.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
                  </div>

                  <div className="history-appointment-actions">
                    <span className={`badge badge-${apt.status.toLowerCase()}`}>
                      {apt.status}
                    </span>
                    {apt.status === 'Completed' && <button type="button" onClick={() => downloadVisitSummary(apt)} className="btn btn-outline" style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem' }}>Download visit summary</button>}
                    {(apt.status === 'Pending' || apt.status === 'Approved') && <button onClick={() => addToCalendar(apt)} className="btn btn-outline" style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem' }}>Add to calendar</button>}
                    {(apt.status === 'Pending' || apt.status === 'Approved') && apt.appointmentDate === todayStr && !apt.checkedInAt && <button onClick={() => checkIn(apt._id)} className="btn btn-primary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem' }}>Check in</button>}

                    {canModify && (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => {
                            if (rescheduleId === apt._id) { setRescheduleId(null); return; }
                            const startDate = apt.appointmentDate >= todayStr ? apt.appointmentDate : todayStr;
                            const firstDate = findNextAvailableDate(startDate, apt.doctor) || startDate;
                            const firstSlot = getDoctorSlotsForDate(apt.doctor, firstDate)[0] || '';
                            setRescheduleId(apt._id);
                            setNewDate(firstDate);
                            setNewSlot(firstSlot);
                          }}
                          className="btn btn-outline"
                          style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem' }}
                        >
                          Reschedule
                        </button>
                        <button
                          onClick={() => handleCancel(apt._id)}
                          className="btn btn-outline"
                          style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem', color: 'var(--danger)' }}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {rescheduleId === apt._id && (
                  <form
                    onSubmit={(e) => handleRescheduleSubmit(e, apt._id)}
                    style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
                  >
                    <DoctorDatePicker ariaLabel="Reschedule appointment date" minDate={todayStr} value={newDate} onChange={(date) => { setNewDate(date); setNewSlot(''); }} availableDays={apt.doctor?.availableDays || []} unavailableDates={apt.doctor?.unavailableDates || []}/>
                    <select
                      value={newSlot}
                      onChange={(e) => setNewSlot(e.target.value)}
                      required
                      disabled={!getDoctorSlotsForDate(apt.doctor, newDate).length}
                      style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border)' }}
                    >
                      {!getDoctorSlotsForDate(apt.doctor, newDate).length && <option value="">No slots scheduled for this day</option>}
                      {getDoctorSlotsForDate(apt.doctor, newDate).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <button type="submit" disabled={!newSlot} className="btn btn-primary" style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem' }}>
                      Save New Slot
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FeedbackForm({ appointment, onSaved, onConflict }) {
  const [rating, setRating] = useState(appointment.feedbackRating || 0);
  const questions = [
    { key: 'listened', label: 'Did the doctor listen to your concern?', options: ['Yes, completely', 'Mostly', 'No'] },
    { key: 'nextSteps', label: 'Were next steps explained clearly?', options: ['Very clearly', 'Somewhat', 'Not clearly'] },
    { key: 'waitTime', label: 'How was your wait time?', options: ['Short', 'Reasonable', 'Long'] },
    { key: 'respect', label: 'Were you treated with respect?', options: ['Always', 'Mostly', 'No'] },
  ];
  const [answers, setAnswers] = useState(appointment.feedbackAnswers || {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const submitted = appointment.feedbackRating != null;
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const { data } = await axiosInstance.put(`/appointments/${appointment._id}/feedback`, { rating, answers });
      const updated = { ...data.appointment };
      onSaved(updated);
      setConfirmation(data.emailNotificationQueued
        ? 'Feedback saved. An email notification is being sent to your doctor.'
        : !data.emailConfigured
          ? 'Feedback saved. Email notifications are not configured on the clinic server.'
          : 'Feedback saved. Your doctor’s account does not have an email address.');
    }
    catch (err) {
      setError(err.response?.data?.message || 'Could not submit feedback.');
      if (err.response?.status === 409) onConflict();
    }
    finally { setBusy(false); }
  };
  return (
    <FormDisclosure label={submitted ? 'View submitted feedback' : 'Leave visit feedback'}>
    <form onSubmit={submit} className="visit-feedback">
      <div className="visit-feedback-heading">
        <div><span className="visit-feedback-eyebrow">VISIT EXPERIENCE</span><strong>{submitted ? 'Your feedback' : 'How was your visit?'}</strong></div>
        <span className="visit-feedback-step">{submitted ? 'Submitted' : 'About 1 minute'}</span>
      </div>
      <span className="visit-feedback-rating-label">Overall experience</span>
      <div className="visit-feedback-stars" aria-label={submitted ? `${rating} out of 5 stars` : 'Choose a rating from 1 to 5 stars'}>
        {[1, 2, 3, 4, 5].map((value) => (
          <button key={value} className={rating >= value ? 'is-selected' : ''} type="button" aria-label={`${value} stars`} aria-pressed={rating === value} disabled={submitted} onClick={() => setRating(value)}>
            ★
          </button>
        ))}
        <span className="visit-feedback-rating-value">{rating ? `${rating} of 5` : 'Choose a rating'}</span>
      </div>
      <p className="visit-feedback-hint">Your answers help your doctor understand what went well and where care can improve.</p>
      <div className="visit-feedback-questions">
        {questions.map(({ key, label, options }) => (
          <fieldset key={key} className="visit-feedback-question" disabled={submitted}>
            <legend>{label}</legend>
            <div className="visit-feedback-options">
              {options.map((option) => (
                <label key={option} className={answers[key] === option ? 'selected' : ''}>
                  <input type="radio" name={`${appointment._id}-${key}`} value={option} checked={answers[key] === option} onChange={() => setAnswers((current) => ({ ...current, [key]: option }))} disabled={submitted} required={!submitted} />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      {submitted ? (
        <span className="visit-feedback-submitted">Feedback submitted</span>
      ) : (
        <button type="submit" className="btn btn-primary visit-feedback-submit" disabled={!rating || questions.some(({ key }) => !answers[key]) || busy}>
          {busy ? 'Submitting…' : 'Submit feedback'}
        </button>
      )}
      {confirmation && <div className="visit-feedback-confirmation" role="status"><span aria-hidden="true">✓</span><p>{confirmation}</p></div>}
      {error && <p role="alert" style={{ color: 'var(--danger)', marginTop: 8 }}>{error}</p>}
    </form>
    </FormDisclosure>
  );
}
