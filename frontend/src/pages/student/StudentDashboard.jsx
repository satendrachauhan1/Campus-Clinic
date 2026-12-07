import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertTriangle, CalendarPlus, Clock3, HeartPulse, Megaphone,
  Phone, ShieldPlus,
} from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { getStaffDisplayName } from '../../utils/staffTitle';

const symptomOptions = [
  'Fever & Cold',
  'Dental Checkup',
  'Sports Injury',
  'Mental Wellness',
  'Skin Consultation',
];

const getLocalDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function StudentDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [appointmentsError, setAppointmentsError] = useState('');
  const [clinicError, setClinicError] = useState('');
  const [announcementError, setAnnouncementError] = useState('');

  useEffect(() => {
    let active = true;
    axiosInstance.get('/appointments/my')
      .then(({ data }) => { if (active) setAppointments(data.appointments || []); })
      .catch((error) => { if (active) setAppointmentsError(error.response?.data?.message || 'Could not load your appointments.'); });
    axiosInstance.get('/doctors/clinics')
      .then(({ data }) => { if (active) setClinics(data.clinics || []); })
      .catch((error) => { if (active) setClinicError(error.response?.data?.message || 'Clinic hours could not be loaded.'); });
    axiosInstance.get('/announcements/active')
      .then(({ data }) => { if (active) setAnnouncements(data.announcements || []); })
      .catch((error) => { if (active) setAnnouncementError(error.response?.data?.message || 'Clinic notices could not be loaded.'); });
    return () => { active = false; };
  }, []);

  const today = getLocalDate();
  const upcoming = useMemo(() => appointments
    .filter((appointment) => ['Pending', 'Approved'].includes(appointment.status) && appointment.appointmentDate >= today)
    .sort((a, b) => `${a.appointmentDate} ${a.timeSlot}`.localeCompare(`${b.appointmentDate} ${b.timeSlot}`)), [appointments, today]);
  const completed = useMemo(() => appointments.filter((appointment) => appointment.status === 'Completed'), [appointments]);
  const recentNotes = useMemo(() => completed
    .filter((appointment) => appointment.doctorNotes?.trim() || appointment.followUpNotes?.trim())
    .sort((a, b) => `${b.appointmentDate} ${b.timeSlot}`.localeCompare(`${a.appointmentDate} ${a.timeSlot}`))
    .slice(0, 4), [completed]);
  const clinic = clinics.find((item) => item.hours) || clinics[0];
  const activeAnnouncement = announcements[0];

  return (
    <div className="student-dashboard">
      <div className="page-header student-dashboard-header">
        <div>
          <h1>Welcome, {user?.name}</h1>
          <p>Manage your campus clinic visits and stay ahead of upcoming appointments.</p>
        </div>
        <Link to="/student/book" className="btn btn-primary">
          <CalendarPlus size={18} /> Book New Appointment
        </Link>
      </div>

      <div className="stats-grid">
        <div className="card stat-card">
          <p>Upcoming Visits</p>
          <p className="student-stat-primary">{upcoming.length}</p>
        </div>
        <div className="card stat-card">
          <p>Completed Visits</p>
          <p className="student-stat-value">{completed.length}</p>
        </div>
        <div className="card stat-card">
          <p>Total Bookings</p>
          <p className="student-stat-value">{appointments.length}</p>
        </div>
      </div>

      <section className="card student-next-visit" aria-labelledby="student-next-visit-title">
        <h2 id="student-next-visit-title">Next Scheduled Visit</h2>
        {appointmentsError && <p className="dashboard-inline-error" role="alert">{appointmentsError}</p>}
        {!appointmentsError && !upcoming.length ? (
          <p className="dashboard-muted">No upcoming clinic visits scheduled.</p>
        ) : upcoming[0] && (
          <div className="student-next-visit-details">
            <div>
              <strong>{getStaffDisplayName(upcoming[0].doctor)} · {upcoming[0].doctor?.specialization}</strong>
              <p>{upcoming[0].appointmentDate} at {upcoming[0].timeSlot} · {upcoming[0].doctor?.roomNumber || 'Room not listed'}</p>
            </div>
            <span className={`badge badge-${upcoming[0].status.toLowerCase()}`}>{upcoming[0].status}</span>
          </div>
        )}
      </section>

      <div className="student-dashboard-modules">
        <section className="card student-dashboard-module student-symptom-finder" aria-labelledby="student-symptom-title">
          <div className="student-module-heading">
            <span className="student-module-icon"><Activity size={19}/></span>
            <div><h2 id="student-symptom-title">Quick Symptom Finder</h2><p>Choose a topic to start booking the right care.</p></div>
          </div>
          <div className="student-symptom-chips">
            {symptomOptions.map((symptom) => (
              <Link key={symptom} to={`/student/book?symptom=${encodeURIComponent(symptom)}`} className="student-symptom-chip">{symptom}</Link>
            ))}
          </div>
          <Link to="/student/book" className="btn btn-primary student-book-cta"><CalendarPlus size={16}/> Book New Appointment</Link>
        </section>

        <section className="card student-dashboard-module student-vitals-card" aria-labelledby="student-vitals-title">
          <div className="student-module-heading">
            <span className="student-module-icon emergency-icon"><HeartPulse size={19}/></span>
            <div><h2 id="student-vitals-title">Health Vitals &amp; Emergency</h2><p>Keep your health and contact details handy.</p></div>
          </div>
          <div className="student-vitals-grid">
            <div><span>Blood Group</span><strong>{user?.bloodGroup || 'Not provided'}</strong></div>
            <div><span>Student ID</span><strong>{user?.studentId || 'Not provided'}</strong></div>
            <div><span>Phone</span><strong><Phone size={14}/>{user?.phone || 'Not provided'}</strong></div>
          </div>
          <p className="student-emergency-note"><ShieldPlus size={15}/> For urgent emergencies, follow your campus emergency procedures.</p>
        </section>

        <section className="card student-dashboard-module" aria-labelledby="student-notes-title">
          <div className="student-module-heading">
            <span className="student-module-icon notes-icon"><Activity size={19}/></span>
            <div><h2 id="student-notes-title">Recent Prescriptions &amp; Doctor Notes</h2><p>Notes from your completed appointments.</p></div>
          </div>
          {recentNotes.length ? (
            <div className="student-notes-list">
              {recentNotes.map((appointment) => (
                <article key={appointment._id} className="student-note-item">
                  <div><strong>{getStaffDisplayName(appointment.doctor)}</strong><span>{appointment.appointmentDate}</span></div>
                  {appointment.doctorNotes?.trim() && <p><strong>Remarks:</strong> {appointment.doctorNotes}</p>}
                  {appointment.followUpNotes?.trim() && <p><strong>Follow-up:</strong> {appointment.followUpNotes}</p>}
                </article>
              ))}
            </div>
          ) : <p className="dashboard-muted">No doctor notes from completed visits yet.</p>}
        </section>

        <section className="card student-dashboard-module student-hours-card" aria-labelledby="student-hours-title">
          <div className="student-module-heading">
            <span className="student-module-icon hours-icon"><Clock3 size={19}/></span>
            <div><h2 id="student-hours-title">Live Clinic Hours &amp; Notices</h2><p>{clinic?.name || 'Campus Clinic'}</p></div>
          </div>
          {clinicError ? <p className="dashboard-inline-error" role="alert">{clinicError}</p> : (
            <p className="student-clinic-hours"><Clock3 size={16}/>{clinic?.hours || 'Clinic hours have not been published.'}</p>
          )}
          {announcementError ? <p className="dashboard-inline-error" role="alert">{announcementError}</p> : activeAnnouncement ? (
            <div className="student-announcement-banner"><Megaphone size={17}/><div><strong>{activeAnnouncement.title || 'Clinic notice'}</strong><p>{activeAnnouncement.message}</p></div></div>
          ) : <p className="student-no-announcement"><AlertTriangle size={15}/> No active clinic notices.</p>}
        </section>
      </div>
    </div>
  );
}
