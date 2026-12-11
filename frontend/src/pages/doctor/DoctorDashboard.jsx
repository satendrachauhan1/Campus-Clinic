import { useState, useEffect } from 'react';
import { CalendarDays, Clock3, BellRing, ArrowRight, Pause, Play, ClipboardPlus, Plus, ShieldCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import FeedbackDialog from '../../components/FeedbackDialog';
import { getStaffTitle } from '../../utils/staffTitle';

const getClinicClock = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
    weekday: new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone }).format(date),
  };
};

const isSlotInPast = (timeSlot, clinicMinutes) => {
  const start = String(timeSlot || '').match(/^(\d{1,2}):(\d{2})\s*(AM|PM)\s*-/i);
  if (!start) return true;

  const hour = Number(start[1]);
  const minute = Number(start[2]);
  if (hour < 1 || hour > 12 || minute > 59) return true;

  let slotMinutes = (hour % 12) * 60 + minute;
  if (start[3].toUpperCase() === 'PM') slotMinutes += 12 * 60;
  return slotMinutes <= clinicMinutes;
};

export default function DoctorDashboard() {
  const { user, updateUser } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkIn, setWalkIn] = useState({ name: '', email: '', phone: '', reason: '', triagePriority: 'Routine', consent: false });
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });
  const [staffTitle, setStaffTitle] = useState('Dr.');
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [savingPause, setSavingPause] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState('');
  const [now, setNow] = useState(() => new Date());

  const fetchAppointments = async () => {
    try {
      const { data } = await axiosInstance.get('/appointments/doctor');
      setAppointments(data.appointments);
      setAppointmentsError('');
    } catch (err) {
      setAppointmentsError(err.response?.data?.message || 'Could not load your appointment schedule.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
    const appointmentRefresh = window.setInterval(fetchAppointments, 30_000);
    axiosInstance.get('/doctors/me').then(({ data }) => {
      setDoctorProfile({ ...data.profile, clinicDate: data.clinicDate, clinicTimeZone: data.clinicTimeZone });
      setStaffTitle(getStaffTitle(data.profile));
      if (data.profile?.user) updateUser({ ...user, ...data.profile.user, role: 'doctor' });
    }).catch((err) => setProfileError(err.response?.data?.message || 'Could not load your doctor profile.'));
    return () => window.clearInterval(appointmentRefresh);
  }, []);

  useEffect(() => {
    const clockRefresh = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(clockRefresh);
  }, []);

  const submitWalkIn = async (event) => {
    event.preventDefault();
    try {
      await axiosInstance.post('/appointments/walk-in', walkIn);
      setWalkIn({ name: '', email: '', phone: '', reason: '', triagePriority: 'Routine', consent: false });
      setWalkInOpen(false);
      fetchAppointments();
      setDialog({ open: true, type: 'success', title: 'Walk-in added', message: 'The patient has been added to today’s clinic queue.' });
    } catch (err) { setDialog({ open: true, type: 'error', title: 'Walk-in not added', message: err.response?.data?.message || 'Could not create a walk-in visit.' }); }
  };

  const clinicClock = getClinicClock(now, doctorProfile?.clinicTimeZone || 'Asia/Kolkata');
  const todayStr = clinicClock.date;
  const todayCount = appointments.filter((a) => a.appointmentDate === todayStr && !['Cancelled', 'NoShow'].includes(a.status)).length;
  const pendingCount = appointments.filter((a) => a.status === 'Pending').length;
  const pendingAlerts = appointments.filter((appointment) => appointment.status === 'Pending')
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 3);
  const completedCount = appointments.filter((a) => a.status === 'Completed').length;
  const todayAppointments = appointments.filter((appointment) => appointment.appointmentDate === todayStr && !['Cancelled', 'NoShow'].includes(appointment.status));
  const availableToday = doctorProfile?.availableDays?.includes(clinicClock.weekday)
    && !doctorProfile.unavailableDates?.includes(todayStr)
    && !(doctorProfile.isPausedToday && (!doctorProfile.pauseDate || doctorProfile.pauseDate === todayStr));
  const todaySlots = doctorProfile?.weeklySchedule?.find((entry) => entry.day === clinicClock.weekday)?.timeSlots
    || (doctorProfile?.availableDays?.includes(clinicClock.weekday) ? doctorProfile?.timeSlots : [])
    || [];
  const todaySchedule = todaySlots.map((timeSlot) => {
    const appointment = todayAppointments.find((item) => item.timeSlot === timeSlot);
    return {
      timeSlot,
      status: appointment?.status || (availableToday && !isSlotInPast(timeSlot, clinicClock.minutes) ? 'Open' : 'Closed'),
    };
  });

  const togglePause = async () => {
    if (!doctorProfile || savingPause) return;
    const isPausedToday = !doctorProfile.isPausedToday;
    setSavingPause(true);
    try {
      const { data } = await axiosInstance.patch('/doctors/toggle-pause', { isPausedToday });
      setDoctorProfile((profile) => ({ ...profile, isPausedToday: data.isPausedToday, pauseDate: data.pauseDate, clinicDate: data.clinicDate }));
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Schedule update failed', message: err.response?.data?.message || 'Could not update today’s availability.' });
    } finally {
      setSavingPause(false);
    }
  };

  if (loading) return <p style={{ color: 'var(--text-muted)' }}>Loading doctor dashboard...</p>;

  return (
    <div>
      <div className="page-header">
        <h1>{staffTitle} {user?.name} — Consultation Desk</h1>
        <p>Monitor today’s clinic schedule, pending requests, and availability controls.</p>
      </div>
      <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))} />

      <section id="queue" className={`card walk-in-card ${walkInOpen ? 'is-open' : ''}`}>
        <div className="walk-in-heading">
          <div className="walk-in-heading-main">
            <span className="walk-in-heading-icon"><ClipboardPlus size={20}/></span>
            <div>
              <div className="walk-in-title-row">
                <h2>Walk-in queue</h2>
                <span className="walk-in-status-label">NO ONLINE BOOKING</span>
              </div>
              <p>Add a patient who arrived at the clinic without an appointment.</p>
            </div>
          </div>
          <button
            className={`btn ${walkInOpen ? 'btn-outline' : 'btn-primary'} walk-in-toggle`}
            type="button"
            aria-expanded={walkInOpen}
            aria-controls="walk-in-form"
            onClick={() => setWalkInOpen((open) => !open)}
          >
            {walkInOpen ? <><X size={16}/> Close form</> : <><Plus size={17}/> Add walk-in</>}
          </button>
        </div>
        <form id="walk-in-form" className="walk-in-form" hidden={!walkInOpen} onSubmit={submitWalkIn}>
          <div className="walk-in-form-heading">
            <div>
              <h3>Patient details</h3>
              <p>Enter the patient’s information and reason for today’s visit.</p>
            </div>
            <span>Required fields marked <b>*</b></span>
          </div>
          <div className="walk-in-fields">
            <label className="walk-in-field">
              <span>Patient name <b>*</b></span>
              <input required autoComplete="name" placeholder="e.g. Alex Morgan" value={walkIn.name} onChange={(e) => setWalkIn({ ...walkIn, name: e.target.value })}/>
            </label>
            <label className="walk-in-field">
              <span>Email address <small>Optional</small></span>
              <input type="email" autoComplete="email" placeholder="name@example.com" value={walkIn.email} onChange={(e) => setWalkIn({ ...walkIn, email: e.target.value })}/>
            </label>
            <label className="walk-in-field">
              <span>Phone number <small>Optional</small></span>
              <input type="tel" autoComplete="tel" placeholder="Enter phone number" value={walkIn.phone} onChange={(e) => setWalkIn({ ...walkIn, phone: e.target.value })}/>
            </label>
            <label className="walk-in-field">
              <span>Priority</span>
              <select value={walkIn.triagePriority} onChange={(e) => setWalkIn({ ...walkIn, triagePriority: e.target.value })}>
                <option>Routine</option>
                <option>Soon</option>
                <option>Urgent</option>
              </select>
            </label>
            <label className="walk-in-field walk-in-reason-field">
              <span>Reason for visit <b>*</b></span>
              <textarea required rows={3} placeholder="Briefly describe the reason for the visit" value={walkIn.reason} onChange={(e) => setWalkIn({ ...walkIn, reason: e.target.value })}/>
            </label>
          </div>
          <label className="walk-in-consent">
            <input type="checkbox" required checked={walkIn.consent} onChange={(e) => setWalkIn({ ...walkIn, consent: e.target.checked })}/>
            <span>
              <strong>Patient consent</strong>
              <small>The patient agrees to have this visit recorded in the clinic system.</small>
            </span>
          </label>
          <div className="walk-in-form-footer">
            <p><ShieldCheck size={15}/> Patient information is recorded securely in the clinic system.</p>
            <button className="btn btn-primary walk-in-submit" type="submit"><ClipboardPlus size={16}/> Add to queue</button>
          </div>
        </form>
      </section>

      <div className="stats-grid">
        <div className="card stat-card">
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Today's Appointments</p>
          <p style={{ fontSize: '1.85rem', fontWeight: 700, color: 'var(--primary)' }}>{todayCount}</p>
        </div>
        <div className="card stat-card">
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Pending Approval</p>
          <p style={{ fontSize: '1.85rem', fontWeight: 700, color: 'var(--warning)' }}>{pendingCount}</p>
        </div>
        <div className="card stat-card">
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Completed Visits</p>
          <p style={{ fontSize: '1.85rem', fontWeight: 700, color: 'var(--success)' }}>{completedCount}</p>
        </div>
      </div>

      <div className="doctor-dashboard-tools">
        <section className="card doctor-timeline-card" aria-labelledby="doctor-timeline-title">
          <div className="dashboard-module-heading">
            <div><h2 id="doctor-timeline-title"><CalendarDays size={18}/> Today’s Schedule Timeline</h2><p>{todayStr}</p></div>
            <span className="doctor-timeline-total">{todaySchedule.length} slots</span>
          </div>
          {profileError ? <p className="dashboard-inline-error" role="alert">{profileError}</p> : todaySchedule.length ? (
            <div className="doctor-timeline-strip">
              {todaySchedule.map((slot) => (
                <div className="doctor-timeline-item" key={slot.timeSlot}>
                  <span className="doctor-timeline-time">{slot.timeSlot}</span>
                  <span className={`doctor-timeline-pill ${slot.status.toLowerCase()}`} aria-label={`${slot.timeSlot}: ${slot.status}`}>
                    <Clock3 size={13}/>{slot.status}
                  </span>
                </div>
              ))}
            </div>
          ) : <p className="dashboard-muted">No appointment slots are configured yet.</p>}
        </section>

        <section className="card doctor-quick-controls" aria-labelledby="doctor-quick-controls-title">
          <div className="dashboard-module-heading">
            <div><h2 id="doctor-quick-controls-title">Doctor Quick Controls</h2><p>Manage today’s remaining appointment slots.</p></div>
          </div>
          {profileError && <p className="dashboard-inline-error" role="alert">{profileError}</p>}
          <div className="doctor-pause-control">
            <div><strong>{doctorProfile?.isPausedToday ? 'Resume remaining slots' : 'Pause remaining slots'}</strong><p>{doctorProfile?.isPausedToday ? 'New bookings are paused for today.' : 'Students can book your remaining available slots.'}</p></div>
            <button type="button" className={`doctor-pause-switch ${doctorProfile?.isPausedToday ? 'paused' : ''}`} role="switch" aria-checked={Boolean(doctorProfile?.isPausedToday)} aria-label="Pause remaining slots for today" disabled={!doctorProfile || savingPause} onClick={togglePause}>
              <span>{savingPause ? '…' : doctorProfile?.isPausedToday ? <Pause size={13}/> : <Play size={13}/>}</span>
            </button>
          </div>
        </section>
      </div>

      <section className="card doctor-dashboard-alerts" aria-labelledby="doctor-dashboard-alerts-title">
        <div className="doctor-dashboard-alerts-heading">
          <div className="doctor-dashboard-alerts-icon"><BellRing size={18}/></div>
          <div><h2 id="doctor-dashboard-alerts-title">New appointment requests</h2><p>Incoming bookings appear here as alerts. Manage all visits in Appointments.</p></div>
          <span className="badge badge-pending">{pendingCount} pending</span>
        </div>
        {appointmentsError ? <p className="dashboard-inline-error" role="alert">{appointmentsError}</p> : pendingAlerts.length ? (
          <div className="doctor-dashboard-alert-list">
            {pendingAlerts.map((appointment) => (
              <article className="doctor-dashboard-alert-item" key={appointment._id}>
                <span className="doctor-dashboard-alert-dot" aria-hidden="true"/>
                <div><strong>New appointment request</strong><p>{appointment.student?.name || appointment.walkInPatient?.name || 'A patient'} requested {appointment.appointmentDate} at {appointment.timeSlot}.</p></div>
                <time dateTime={appointment.createdAt}>{appointment.createdAt ? new Date(appointment.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'New'}</time>
              </article>
            ))}
          </div>
        ) : <p className="doctor-dashboard-no-alerts">No new appointment requests are waiting for review.</p>}
        <Link to="/doctor/appointments?status=Pending" className="doctor-dashboard-alert-link">Review pending requests <ArrowRight size={16}/></Link>
      </section>
    </div>
  );
}
