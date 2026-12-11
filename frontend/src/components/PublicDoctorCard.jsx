import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock3, MapPin, Stethoscope } from 'lucide-react';
import DoctorPhoto from './DoctorPhoto';
import { getStaffDisplayName } from '../utils/staffTitle';
import { FALLBACK_CLINIC } from '../utils/clinicLocations';

export default function PublicDoctorCard({ doctor, compact = false, list = false }) {
  const displayName = getStaffDisplayName(doctor, 'Clinic doctor');
  const slots = doctor.availabilityChecked ? (doctor.selectedDateSlots || []) : (doctor.timeSlots || []);
  const shownSlots = slots.slice(0, compact ? 2 : 4);
  const availabilityLabel = doctor.availabilityChecked ? (slots.length ? `${slots.length} slot${slots.length === 1 ? '' : 's'} open` : 'No open slots') : 'Weekly schedule';
  if (list) return <article className="directory-doctor-card doctor-directory-row">
    <div className={`directory-doctor-cover ${doctor.availabilityChecked && !slots.length ? 'directory-doctor-cover-full' : ''}`}><span className="directory-active-pill"><i/>{availabilityLabel}</span></div>
    <div className="doctor-directory-row-content">
      <div className="doctor-directory-profile"><DoctorPhoto src={doctor.profilePicture} name={displayName} className="directory-doctor-photo"/><div className="doctor-directory-name"><h3>{displayName}</h3><p>{doctor.specialization || 'Campus clinician'}{doctor.qualification ? ` · ${doctor.qualification}` : ''}</p>{doctor.experienceYears ? <p>{doctor.experienceYears} years of experience</p> : null}{doctor.languages?.length ? <p>Languages: {doctor.languages.join(', ')}</p> : null}</div><span className={`doctor-mobile-status${doctor.availabilityChecked && !slots.length ? ' is-full' : ''}`}><i/>{availabilityLabel}</span></div>
      <div className="doctor-directory-facts">
        <div className="directory-doctor-location"><MapPin size={17}/><span>{FALLBACK_CLINIC.name} · {FALLBACK_CLINIC.address}</span></div>
        {doctor.roomNumber && <div className="directory-doctor-room"><MapPin size={16}/><span>{doctor.roomNumber}</span></div>}
        <div className="directory-doctor-availability"><div className="directory-section-label"><CalendarDays size={15}/> Clinic days</div><div className="directory-day-list">{doctor.availableDays?.length ? doctor.availableDays.map((day) => <span key={day}>{day.slice(0, 3)}</span>) : <small>Schedule to be announced</small>}</div></div>
        <div className="directory-doctor-availability"><div className="directory-section-label"><Clock3 size={15}/>{doctor.availabilityChecked ? `Open slots · ${doctor.selectedDate}` : 'Appointment times'}</div><div className="directory-slot-list">{shownSlots.length ? shownSlots.map((slot) => <span key={slot}>{slot}</span>) : <small>{doctor.availabilityChecked ? 'No open slots on this date' : 'Contact clinic for availability'}</small>}{slots.length > shownSlots.length && <small>+{slots.length - shownSlots.length} more</small>}</div></div>
      </div>
      <Link to={`/login?portal=student&redirect=${encodeURIComponent(`/student/book?doctor=${doctor._id}`)}`} className="directory-book-link">Sign in to book an appointment <ArrowRight size={17}/></Link>
    </div>
  </article>;
  return <article className={`directory-doctor-card ${compact ? 'compact-doctor-card' : ''}`}>
    <div className={`directory-doctor-cover ${doctor.availabilityChecked && !slots.length ? 'directory-doctor-cover-full' : ''}`}><span className="directory-active-pill"><i/>{availabilityLabel}</span></div>
    <div className="directory-doctor-content">
      <DoctorPhoto src={doctor.profilePicture} name={displayName} className="directory-doctor-photo"/>
      <div className="directory-doctor-heading"><div><h3>{displayName}</h3><p>{doctor.specialization || 'Campus clinician'}{doctor.qualification ? ` · ${doctor.qualification}` : ''}</p>{doctor.experienceYears ? <p>{doctor.experienceYears} years of experience</p> : null}{doctor.languages?.length ? <p>Languages: {doctor.languages.join(', ')}</p> : null}</div><span className="directory-doctor-mark"><Stethoscope size={18}/></span></div>
      <div className="directory-doctor-location"><MapPin size={17}/><span>{doctor.clinic?.name || 'Campus Clinic'}{doctor.clinic?.location ? ` · ${doctor.clinic.location}` : ''}</span></div>
      {doctor.roomNumber && <div className="directory-doctor-room"><MapPin size={16}/><span>{doctor.roomNumber}</span></div>}
      <div className="directory-doctor-availability directory-doctor-days"><div className="directory-section-label"><CalendarDays size={15}/> Clinic days</div><div className="directory-day-list">{doctor.availableDays?.length ? doctor.availableDays.map((day) => <span key={day}>{day.slice(0, 3)}</span>) : <small>Schedule to be announced</small>}</div></div>
      <div className="directory-doctor-availability directory-doctor-times"><div className="directory-section-label"><Clock3 size={15}/>{doctor.availabilityChecked ? `Open slots · ${doctor.selectedDate}` : 'Appointment times'}</div><div className="directory-slot-list">{shownSlots.length ? shownSlots.map((slot) => <span key={slot}>{slot}</span>) : <small>{doctor.availabilityChecked ? 'No open slots on this date' : 'Contact clinic for availability'}</small>}{slots.length > shownSlots.length && <small>+{slots.length - shownSlots.length} more</small>}</div></div>
      <Link to={`/login?portal=student&redirect=${encodeURIComponent(`/student/book?doctor=${doctor._id}`)}`} className="directory-book-link">Sign in to book an appointment <ArrowRight size={17}/></Link>
    </div>
  </article>;
}
