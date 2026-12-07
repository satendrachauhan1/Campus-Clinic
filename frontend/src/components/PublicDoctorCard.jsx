import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock3, MapPin, Stethoscope } from 'lucide-react';
import DoctorPhoto from './DoctorPhoto';
import { getStaffDisplayName } from '../utils/staffTitle';

export default function PublicDoctorCard({ doctor, compact = false }) {
  const displayName = getStaffDisplayName(doctor, 'Clinic doctor');
  const slots = doctor.availabilityChecked ? (doctor.selectedDateSlots || []) : (doctor.timeSlots || []);
  const shownSlots = slots.slice(0, compact ? 2 : 4);
  const availabilityLabel = doctor.availabilityChecked ? (slots.length ? `${slots.length} slot${slots.length === 1 ? '' : 's'} open` : 'No open slots') : 'Weekly schedule';
  return <article className={`directory-doctor-card ${compact ? 'compact-doctor-card' : ''}`}>
    <div className={`directory-doctor-cover ${doctor.availabilityChecked && !slots.length ? 'directory-doctor-cover-full' : ''}`}><span className="directory-active-pill"><i/>{availabilityLabel}</span></div>
    <div className="directory-doctor-content">
      <DoctorPhoto src={doctor.profilePicture} name={displayName} className="directory-doctor-photo"/>
      <div className="directory-doctor-heading"><div><h3>{displayName}</h3><p>{doctor.specialization || 'Campus clinician'}{doctor.qualification ? ` · ${doctor.qualification}` : ''}</p></div><span className="directory-doctor-mark"><Stethoscope size={18}/></span></div>
      <div className="directory-doctor-location"><MapPin size={17}/><span>{doctor.clinic?.name || 'Campus Clinic'}{doctor.clinic?.location ? ` · ${doctor.clinic.location}` : ''}</span></div>
      {doctor.roomNumber && <div className="directory-doctor-room"><MapPin size={16}/><span>{doctor.roomNumber}</span></div>}
      <div className="directory-doctor-availability directory-doctor-days"><div className="directory-section-label"><CalendarDays size={15}/> Clinic days</div><div className="directory-day-list">{doctor.availableDays?.length ? doctor.availableDays.map((day) => <span key={day}>{day.slice(0, 3)}</span>) : <small>Schedule to be announced</small>}</div></div>
      <div className="directory-doctor-availability directory-doctor-times"><div className="directory-section-label"><Clock3 size={15}/>{doctor.availabilityChecked ? `Open slots · ${doctor.selectedDate}` : 'Appointment times'}</div><div className="directory-slot-list">{shownSlots.length ? shownSlots.map((slot) => <span key={slot}>{slot}</span>) : <small>{doctor.availabilityChecked ? 'No open slots on this date' : 'Contact clinic for availability'}</small>}{slots.length > shownSlots.length && <small>+{slots.length - shownSlots.length} more</small>}</div></div>
      <Link to="/login?portal=student" className="directory-book-link">Sign in to book <ArrowRight size={17}/></Link>
    </div>
  </article>;
}
