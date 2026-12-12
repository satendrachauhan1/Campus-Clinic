import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CalendarCheck,
  BellRing,
  CheckCircle2,
  ShieldCheck,
  Stethoscope,
  Clock,
  HeartPulse,
  UserCheck,
  ArrowRight,
  ClipboardCheck,
  CalendarClock,
  BarChart3,
  UsersRound,
  UserRound,
  MapPin,
  Search,
  CalendarDays,
  AlertTriangle,
  MessageCircle,
  Phone,
  Mail,
  Pill,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ModalPortal from '../components/ModalPortal';
import axiosInstance from '../api/axiosInstance';
import PublicDoctorCard from '../components/PublicDoctorCard';
import HealthTopics from '../components/HealthTopics';
import PharmacyStore from '../components/PharmacyStore';
import PublicHeader from '../components/PublicHeader';
import ContentSkeleton from '../components/ContentSkeleton';
import DoctorDatePicker from '../components/DoctorDatePicker';
import { getStaffDisplayName } from '../utils/staffTitle';
import { findNextAvailableDate, getDatesUnavailableForAllDoctors, getWeekdayAvailability, isDoctorAvailableOnDate } from '../utils/doctorSchedule';
import useScrollMotion from '../hooks/useScrollMotion';
import './Home.css';

export default function Home() {
  const scrollMotionRef = useRef(null);
  useScrollMotion(scrollMotionRef);
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorsError, setDoctorsError] = useState('');
  const [doctorSearch, setDoctorSearch] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('all');
  const [availabilityDate, setAvailabilityDate] = useState(() => { const date = new Date(); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 10); });
  const [availability, setAvailability] = useState({});
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [clinics, setClinics] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [nextAppointment, setNextAppointment] = useState(null);
  const [appointmentLoading, setAppointmentLoading] = useState(false);
  const [showBookingPrompt, setShowBookingPrompt] = useState(false);
  const [previewSection, setPreviewSection] = useState('overview');
  const [previewDevice, setPreviewDevice] = useState('web');
  const navigate = useNavigate();

  const loadDoctors = async () => {
    setDoctorsLoading(true); setDoctorsError('');
    try {
      const { data } = await axiosInstance.get('/doctors', { params: { refresh: Date.now() }, headers: { 'Cache-Control': 'no-cache' } });
      setDoctors(Array.isArray(data.doctors) ? data.doctors : []);
    } catch (err) {
      setDoctors([]);
      setDoctorsError(err.response?.data?.message || 'Could not reach the clinic server. Start the backend and confirm MongoDB is connected, then try again.');
    } finally { setDoctorsLoading(false); }
  };
  useEffect(() => { loadDoctors(); }, []);

  useEffect(() => {
    if (!doctors.length) return;
    const dateRules = { availableDays: getWeekdayAvailability(doctors), unavailableDates: getDatesUnavailableForAllDoctors(doctors) };
    if (isDoctorAvailableOnDate(dateRules, availabilityDate)) return;
    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    const todayStr = today.toISOString().slice(0, 10);
    const nextDate = findNextAvailableDate(availabilityDate >= todayStr ? availabilityDate : todayStr, dateRules);
    if (nextDate) setAvailabilityDate(nextDate);
  }, [doctors]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([axiosInstance.get('/doctors/clinics'), axiosInstance.get('/doctors/announcements')]).then(([clinicResult, announcementResult]) => {
      if (!active) return;
      if (clinicResult.status === 'fulfilled') setClinics(clinicResult.value.data.clinics || []);
      if (announcementResult.status === 'fulfilled') setAnnouncements(announcementResult.value.data.announcements || []);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!doctors.length || !availabilityDate) { setAvailability({}); return undefined; }
    let active = true;
    setAvailabilityLoading(true);
    setAvailabilityError(false);
    const refreshAvailability = () => axiosInstance.get('/doctors/availability', { params: { date: availabilityDate } })
      .then(({ data }) => {
        if (active) {
          setAvailability(Object.fromEntries((data.availability || []).map((item) => [item.doctorId, item.freeSlots])));
          setAvailabilityError(false);
        }
      })
      .catch(() => {
        if (active) { setAvailability({}); setAvailabilityError(true); }
      })
      .finally(() => { if (active) setAvailabilityLoading(false); });
    refreshAvailability();
    const refreshInterval = window.setInterval(refreshAvailability, 60_000);
    return () => { active = false; window.clearInterval(refreshInterval); };
  }, [doctors, availabilityDate]);

  useEffect(() => {
    if (user?.role !== 'student') { setNextAppointment(null); return undefined; }
    let active = true;
    setAppointmentLoading(true);
    axiosInstance.get('/appointments/my').then(({ data }) => {
      if (!active) return;
      const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
      const todayString = today.toISOString().slice(0, 10);
      const future = (data.appointments || []).filter((item) => ['Pending', 'Approved'].includes(item.status) && item.appointmentDate >= todayString)
        .sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate) || new Date(`2000-01-01 ${a.timeSlot?.split(' - ')[0] || '12:00 AM'}`) - new Date(`2000-01-01 ${b.timeSlot?.split(' - ')[0] || '12:00 AM'}`));
      setNextAppointment(future[0] || null);
    }).catch(() => { if (active) setNextAppointment(null); }).finally(() => { if (active) setAppointmentLoading(false); });
    return () => { active = false; };
  }, [user?._id, user?.role]);

  const specialties = [...new Set(doctors.map((doctor) => doctor.specialization).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const homeDateRules = { availableDays: getWeekdayAvailability(doctors), unavailableDates: getDatesUnavailableForAllDoctors(doctors) };
  const visibleDoctors = doctors.filter((doctor) => {
    const searchValue = doctorSearch.trim().toLowerCase();
    const matchesSearch = !searchValue || `${doctor.user?.name || ''} ${doctor.specialization || ''} ${doctor.qualification || ''}`.toLowerCase().includes(searchValue);
    return matchesSearch && (specialtyFilter === 'all' || doctor.specialization === specialtyFilter);
  });
  const availableDoctorCount = doctors.filter((doctor) => availability[doctor._id]?.length > 0).length;
  const contactClinic = clinics.find((clinic) => clinic.phone || clinic.email || clinic.whatsapp || clinic.hours) || clinics[0];
  const formatAppointmentDate = (value) => new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div ref={scrollMotionRef} className="home-wrapper clinic-homepage">
      <PublicHeader />
      {showBookingPrompt && <ModalPortal><div className="feedback-backdrop"><section className="feedback-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-prompt-title"><h2 id="booking-prompt-title">Sign in to book an appointment</h2><p>To book a campus clinic appointment, sign in to your student account. New here? Create a student account first.</p><div className="clinic-dialog-actions"><button type="button" className="btn btn-outline" onClick={() => setShowBookingPrompt(false)}>Cancel</button><button type="button" className="btn btn-outline" onClick={() => navigate('/login?portal=student&redirect=%2Fstudent%2Fbook')}>Sign In</button><button type="button" className="btn btn-primary" onClick={() => navigate('/register')}>Sign Up</button></div></section></div></ModalPortal>}

      <main className="clinic-landing">
        <section className="clinic-hero" aria-labelledby="clinic-hero-title">
          <div className="clinic-hero-orb clinic-hero-orb-left" aria-hidden="true"/><div className="clinic-hero-orb clinic-hero-orb-right" aria-hidden="true"/>
          <div className="clinic-hero-copy">
            <span className="clinic-kicker"><HeartPulse size={15}/> CAMPUS HEALTH, MADE SIMPLE</span>
            <h1 id="clinic-hero-title">Your health.<br/><span>Our campus.</span></h1>
            <p>Book a clinic visit, meet your care team, and keep every next step in one calm, simple place.</p>
            <div className="clinic-hero-actions"><button type="button" className="clinic-primary-cta" onClick={() => user?.role === 'student' ? navigate('/student/book') : user ? navigate(`/${user.role}/dashboard`) : setShowBookingPrompt(true)}>{user ? (user.role === 'student' ? 'Book an appointment' : 'Open my portal') : 'Book an appointment'} <ArrowRight size={18}/></button><Link to="/doctors" className="clinic-text-link">Meet the care team <ArrowRight size={16}/></Link></div>
            <div className="clinic-hero-proof"><span><ShieldCheck size={16}/> Private student accounts</span><span><Clock size={16}/> Flexible clinic availability</span></div>
          </div>
          <div className="clinic-preview-wrap">
            <div className="clinic-preview-ambient" aria-hidden="true"><span/><span/><span/></div>
            <div className="clinic-preview-shell">
              <div className="clinic-preview-toolbar"><div className="clinic-preview-dots"><i/><i/><i/></div><span className="clinic-preview-brand"><Activity size={15}/> Campus Clinic</span><div className="clinic-preview-device-switch" role="group" aria-label="Preview device"><button type="button" className={previewDevice === 'web' ? 'active' : ''} onClick={() => setPreviewDevice('web')}>Web</button><button type="button" className={previewDevice === 'mobile' ? 'active' : ''} onClick={() => setPreviewDevice('mobile')}>Mobile</button></div></div>
              <div className={`clinic-preview-stage ${previewDevice === 'mobile' ? 'is-mobile' : ''}`}>
                <nav className="clinic-preview-rail" aria-label="Preview clinic portal"><span className="clinic-rail-logo"><Activity size={18}/></span>{[{ id: 'overview', label: 'Overview', Icon: BarChart3 }, { id: 'doctors', label: 'Care team', Icon: Stethoscope }, { id: 'appointments', label: 'Visits', Icon: CalendarCheck }, { id: 'pharmacy', label: 'Pharmacy', Icon: HeartPulse }].map(({ id, label, Icon }) => <button key={id} type="button" className={previewSection === id ? 'active' : ''} onClick={() => setPreviewSection(id)} aria-pressed={previewSection === id}><Icon size={16}/><span>{label}</span></button>)}<span className="clinic-rail-avatar"><UserRound size={16}/></span></nav>
                <div className="clinic-preview-content">
                  <div className="clinic-preview-topline"><div><small>STUDENT PORTAL</small><h2>{previewSection === 'overview' ? 'Good to see you' : previewSection === 'doctors' ? 'Find your care team' : previewSection === 'appointments' ? 'Your clinic visits' : 'Medicine guide'}</h2></div><span className="clinic-preview-date"><CalendarDays size={13}/> {new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div>
                  {previewSection === 'overview' && <><div className="clinic-preview-stats"><article><span className="clinic-preview-stat-icon mint"><CalendarCheck size={15}/></span><small>My next visit</small><strong>{nextAppointment ? formatAppointmentDate(nextAppointment.appointmentDate).split(',')[0] : 'Ready when you are'}</strong></article><article><span className="clinic-preview-stat-icon blue"><Stethoscope size={15}/></span><small>Active clinicians</small><strong>{doctorsLoading ? 'Loading…' : doctorsError ? 'Browse doctors' : doctors.length + ' available'}</strong></article><article><span className="clinic-preview-stat-icon peach"><BellRing size={15}/></span><small>Clinic updates</small><strong>{announcements.length ? `${announcements.length} new notice${announcements.length === 1 ? '' : 's'}` : 'You’re all caught up'}</strong></article></div><div className="clinic-preview-lower"><article className="clinic-preview-appointment"><div className="clinic-preview-card-heading"><strong>{nextAppointment ? 'Upcoming appointment' : 'A visit, made simple'}</strong><span><CalendarCheck size={14}/></span></div><div className="clinic-preview-doctor"><span className="clinic-preview-doctor-avatar"><Stethoscope size={18}/></span><div><b>{nextAppointment ? getStaffDisplayName(nextAppointment.doctor, 'Clinic clinician') : 'Campus clinic care'}</b><small>{nextAppointment?.doctor?.specialization || 'Appointments and follow-up in one place'}</small></div></div><div className="clinic-preview-meta"><span><Clock size={13}/>{nextAppointment ? `${formatAppointmentDate(nextAppointment.appointmentDate)} · ${nextAppointment.timeSlot}` : 'Choose a time that fits your day'}</span><span className="clinic-preview-status"><i/> {nextAppointment?.status || 'Booking available'}</span></div></article><article className="clinic-preview-openings"><div className="clinic-preview-card-heading"><strong>Explore care</strong><Link to="/doctors">View all <ArrowRight size={12}/></Link></div><p>Browse clinicians, specialties, and open appointment times.</p><div className="clinic-preview-week"><span><small>MON</small><b>08</b></span><span className="selected"><small>TUE</small><b>09</b></span><span><small>WED</small><b>10</b></span><span><small>THU</small><b>11</b></span><span><small>FRI</small><b>12</b></span></div></article></div></>}
                  {previewSection === 'doctors' && <div className="clinic-preview-focus"><span className="clinic-preview-focus-icon"><Stethoscope size={24}/></span><small>YOUR CAMPUS CARE TEAM</small><strong>{doctorsLoading ? 'Meet your care team' : `${doctors.length || 'Our'} campus clinicians`}</strong><p>Explore specialties and check appointment availability before you book.</p><Link to="/doctors">Browse doctors <ArrowRight size={14}/></Link></div>}
                  {previewSection === 'appointments' && <div className="clinic-preview-focus"><span className="clinic-preview-focus-icon"><CalendarCheck size={24}/></span><small>APPOINTMENTS, WITHOUT THE GUESSWORK</small><strong>{nextAppointment ? 'Your next visit is on the calendar' : 'Find a time that works for you'}</strong><p>{nextAppointment ? `${formatAppointmentDate(nextAppointment.appointmentDate)} at ${nextAppointment.timeSlot}` : 'Request a slot, follow its status, and keep visit details close.'}</p><button type="button" onClick={() => user?.role === 'student' ? navigate('/student/book') : user ? navigate(`/${user.role}/dashboard`) : setShowBookingPrompt(true)}>{user ? (user.role === 'student' ? 'Book an appointment' : 'Open my appointments') : 'Start booking'} <ArrowRight size={14}/></button></div>}
                  {previewSection === 'pharmacy' && <div className="clinic-preview-focus"><span className="clinic-preview-focus-icon"><HeartPulse size={24}/></span><small>LEARN BEFORE YOU VISIT</small><strong>Explore the medicine guide</strong><p>Browse medicine references by use, specialty, and formulation.</p><Link to="/pharmacy">Visit pharmacy <ArrowRight size={14}/></Link></div>}
                  <div className="clinic-preview-bottom"><span><ShieldCheck size={13}/> Your clinic information stays private</span><span className="clinic-preview-page-dots"><i className="active"/><i/><i/></span></div>
                </div>
              </div>
            </div>
            <div className="clinic-preview-note"><span><CheckCircle2 size={16}/></span><div><b>Care in one place</b><small>Book, prepare, and follow up</small></div></div>
          </div>
        </section>

        <section className="clinic-mobile-highlights" aria-label="Campus clinic at a glance">
          <article><span><Stethoscope size={18}/></span><strong>{doctorsLoading ? '…' : doctors.length}</strong><small>Care team</small></article>
          <article><span><Clock size={18}/></span><strong>{availabilityLoading ? '…' : availableDoctorCount}</strong><small>With openings</small></article>
          <article><span><MapPin size={18}/></span><strong>{clinics.length}</strong><small>Clinic locations</small></article>
          <article><span><BellRing size={18}/></span><strong>{announcements.length}</strong><small>Clinic updates</small></article>
        </section>

        <section className="clinic-mobile-quick-access" aria-labelledby="mobile-quick-access-title">
          <div className="clinic-mobile-section-title"><span>CARE, MADE SIMPLE</span><h2 id="mobile-quick-access-title">What can we help with?</h2></div>
          <div className="clinic-mobile-quick-grid">
            <button type="button" onClick={() => user?.role === 'student' ? navigate('/student/book') : user ? navigate(`/${user.role}/dashboard`) : setShowBookingPrompt(true)}><span><CalendarCheck size={21}/></span><b>Book appointment</b><small>Choose a visit time</small><ArrowRight size={16}/></button>
            <Link to="/doctors"><span><Stethoscope size={21}/></span><b>Meet doctors</b><small>Find your care team</small><ArrowRight size={16}/></Link>
            <Link to="/pharmacy"><span><Pill size={21}/></span><b>Pharmacy services</b><small>Browse medicine guide</small><ArrowRight size={16}/></Link>
            <Link to="/about"><span><Info size={21}/></span><b>Health information</b><small>Learn about the clinic</small><ArrowRight size={16}/></Link>
          </div>
        </section>

        <section className="clinic-mobile-next-visit" aria-live="polite">
          {user?.role === 'student' && appointmentLoading ? <><span className="clinic-mobile-visit-icon"><CalendarClock size={22}/></span><div><small>YOUR APPOINTMENTS</small><strong>Checking your next visit…</strong><p>Your appointment details will appear here.</p></div></> : user?.role === 'student' && nextAppointment ? <><span className="clinic-mobile-visit-icon"><CalendarClock size={22}/></span><div><small>UPCOMING APPOINTMENT</small><strong>{formatAppointmentDate(nextAppointment.appointmentDate)}</strong><p>{getStaffDisplayName(nextAppointment.doctor, 'Clinic clinician')} · {nextAppointment.timeSlot}</p></div><Link to="/student/history" aria-label="View appointment details"><ArrowRight size={18}/></Link></> : <><span className="clinic-mobile-visit-icon"><CalendarClock size={22}/></span><div><small>YOUR FIRST VISIT</small><strong>Ready when you are</strong><p>Book a campus clinic appointment in a few simple steps.</p></div><button type="button" onClick={() => user?.role === 'student' ? navigate('/student/book') : user ? navigate(`/${user.role}/dashboard`) : setShowBookingPrompt(true)}>Book <ArrowRight size={15}/></button></>}
        </section>

        <div className="clinic-quick-strip" aria-label="Clinic shortcuts"><Link to="/doctors"><span><Stethoscope size={18}/></span><b>{doctorsLoading ? 'Meet the doctors' : `${doctors.length} clinicians`}</b><small>Find your care team</small><ArrowRight size={15}/></Link><Link to="/contact"><span><MapPin size={18}/></span><b>Clinic information</b><small>Hours and locations</small><ArrowRight size={15}/></Link><button type="button" onClick={() => user?.role === 'student' ? navigate('/student/book') : user ? navigate(`/${user.role}/dashboard`) : setShowBookingPrompt(true)}><span><CalendarCheck size={18}/></span><b>{user ? (user.role === 'student' ? 'Book appointment' : 'My clinic portal') : 'Book a visit'}</b><small>{user ? (user.role === 'student' ? 'Choose a clinician and time' : 'See your next steps') : 'Start with your account'}</small><ArrowRight size={15}/></button></div>

        {announcements.length > 0 && <section className="clinic-announcements" aria-labelledby="clinic-announcements-title"><div><span className="clinic-section-icon"><BellRing size={18}/></span><div><small>FROM YOUR CLINIC</small><h2 id="clinic-announcements-title">Latest updates</h2></div></div><div className="clinic-announcement-list">{announcements.slice(0, 3).map((announcement) => <article key={announcement._id}><span>{announcement.type}</span><div><h3>{announcement.title}</h3><p>{announcement.message}</p></div></article>)}</div></section>}

        <section className="clinic-steps-section" aria-labelledby="clinic-steps-title"><div className="clinic-section-heading"><span className="clinic-kicker"><Activity size={14}/> A SIMPLE WAY TO GET CARE</span><h2 id="clinic-steps-title">From “I need a visit”<br/><span>to “I’m taken care of.”</span></h2><p>Everything you need for your campus clinic visit, all in one connected experience.</p></div><div className="clinic-steps-grid"><article><span className="clinic-step-number">01</span><span className="clinic-step-icon"><UserCheck size={21}/></span><h3>Find your clinician</h3><p>Browse the campus care team by specialty and see who is available.</p><Link to="/doctors">Explore doctors <ArrowRight size={14}/></Link></article><article><span className="clinic-step-number">02</span><span className="clinic-step-icon"><CalendarCheck size={21}/></span><h3>Choose a visit time</h3><p>Request an open slot that works around classes and campus life.</p><button type="button" onClick={() => user?.role === 'student' ? navigate('/student/book') : user ? navigate(`/${user.role}/dashboard`) : setShowBookingPrompt(true)}>Start booking <ArrowRight size={14}/></button></article><article><span className="clinic-step-number">03</span><span className="clinic-step-icon"><ClipboardCheck size={21}/></span><h3>Stay in the loop</h3><p>Follow appointment updates and keep your visit details close by.</p><Link to={user?.role === 'student' ? '/student/history' : '/contact'}>{user?.role === 'student' ? 'View appointments' : 'Learn more'} <ArrowRight size={14}/></Link></article></div></section>

        {user?.role === 'student' && <section className="clinic-next-visit"><div className="clinic-next-visit-icon"><CalendarClock size={24}/></div><div><small>YOUR PERSONAL CLINIC SPACE</small><h2>{appointmentLoading ? 'Checking your upcoming visits…' : nextAppointment ? 'Your next visit is coming up' : 'Your clinic portal is ready when you are'}</h2><p>{nextAppointment ? `${getStaffDisplayName(nextAppointment.doctor, 'Clinic clinician')} · ${formatAppointmentDate(nextAppointment.appointmentDate)} · ${nextAppointment.timeSlot}` : 'Book a visit, follow your appointment, and see next steps from your student dashboard.'}</p></div><Link to={nextAppointment ? '/student/history' : '/student/book'}>{nextAppointment ? 'View visit' : 'Book a visit'} <ArrowRight size={15}/></Link></section>}

        <section className="home-section home-doctors-section clinic-care-section" aria-labelledby="home-doctors-title"><div className="clinic-section-heading"><span className="clinic-kicker"><Stethoscope size={14}/> MEET THE PEOPLE BEHIND YOUR CARE</span><h2 id="home-doctors-title">Good care starts<br/><span>with the right person.</span></h2><p>Get to know your active campus clinicians and find a time to meet.</p></div>
          {!doctorsLoading && !doctorsError && doctors.length > 0 && <div className="home-doctor-filters"><label className="home-doctor-search"><Search size={18}/><input type="search" aria-label="Search doctors by name or specialty" placeholder="Search doctor or specialty" value={doctorSearch} onChange={(event) => setDoctorSearch(event.target.value)}/></label><label className="home-specialty-filter">Specialty<select value={specialtyFilter} onChange={(event) => setSpecialtyFilter(event.target.value)} aria-label="Filter by specialty"><option value="all">All specialties</option>{specialties.map((specialty) => <option value={specialty} key={specialty}>{specialty}</option>)}</select></label><div className="home-date-filter"><CalendarDays size={17}/><div className="home-date-filter-copy"><span>Check openings on</span><small>Choose a clinic date</small></div><DoctorDatePicker ariaLabel="Check doctor openings date" minDate={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)} value={availabilityDate} onChange={setAvailabilityDate} availableDays={homeDateRules.availableDays} unavailableDates={homeDateRules.unavailableDates}/></div><span className={`home-availability-status ${availabilityError ? 'has-error' : ''}`} role="status">{availabilityLoading ? 'Checking openings…' : availabilityError ? 'Could not check live openings' : availableDoctorCount === 0 ? 'No doctors have open slots on this date' : `${availableDoctorCount} doctor${availableDoctorCount === 1 ? ' has' : 's have'} open slots on this date`}</span></div>}
          {doctorsLoading ? <ContentSkeleton type="doctor" count={3} label="Loading campus doctors"/> : doctorsError ? <div className="card doctor-list-status" role="alert"><p>{doctorsError}</p><button type="button" className="btn btn-primary" onClick={loadDoctors} style={{ marginTop: 12 }}>Try again</button></div> : doctors.length ? <><div className="doctors-card-grid">{visibleDoctors.slice(0, 3).map((doctor) => <PublicDoctorCard doctor={{ ...doctor, selectedDate: availabilityDate, selectedDateSlots: availability[doctor._id] || [], availabilityChecked: !availabilityLoading && !availabilityError && Object.prototype.hasOwnProperty.call(availability, doctor._id) }} compact key={doctor._id} />)}</div>{visibleDoctors.length === 0 && <div className="card doctor-list-status"><p>No doctors match those filters.</p><button type="button" className="btn btn-outline" onClick={() => { setDoctorSearch(''); setSpecialtyFilter('all'); }}>Clear filters</button></div>}<div className="home-doctors-action"><Link to="/doctors" className="btn btn-outline">View all clinicians <ArrowRight size={16}/></Link></div></> : <p className="doctor-list-status">Clinic staff profiles will appear here as they are added to the clinic.</p>}
        </section>

        <HealthTopics />
        <section className="clinic-pharmacy-callout"><div><span className="clinic-kicker"><HeartPulse size={14}/> EVERYDAY HEALTH, BETTER INFORMED</span><h2>Curious about a medicine?</h2><p>Search the campus medicine reference by name, listed indication, care area, or formulation. Use the information to support a conversation with your doctor or pharmacist.</p><Link to="/pharmacy" className="clinic-primary-cta">Browse the medicine catalogue <ArrowRight size={16}/></Link></div><div className="clinic-pharmacy-art" aria-hidden="true"><span className="clinic-pill-shape"><i/></span><span className="clinic-pharmacy-plus">+</span><span className="clinic-pharmacy-orbit"/></div></section>
        <PharmacyStore />

        <section className="clinic-support-section"><div className="clinic-support-copy"><span className="clinic-kicker"><HeartPulse size={14}/> HERE WHEN YOU NEED US</span><h2>Let’s make your next step easy.</h2><p>Find clinic hours and contact details, or reach out to your campus care team with a question.</p><Link to="/contact" className="clinic-text-link">Clinic locations & contact <ArrowRight size={15}/></Link></div><div className="clinic-support-cards">{contactClinic?.phone && <a href={`tel:${contactClinic.phone.replace(/[^+\d]/g, '')}`}><span><Phone size={17}/></span><small>CALL THE CLINIC</small><b>{contactClinic.phone}</b></a>}{contactClinic?.email && <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contactClinic.email)}`}><span><Mail size={17}/></span><small>EMAIL THE CLINIC</small><b>{contactClinic.email}</b></a>}{contactClinic?.hours && <div><span><Clock size={17}/></span><small>CLINIC HOURS</small><b>{contactClinic.hours}</b></div>}{!contactClinic?.phone && !contactClinic?.email && !contactClinic?.hours && <Link to="/contact"><span><MapPin size={17}/></span><small>CLINIC DETAILS</small><b>View locations and hours</b></Link>}</div></section>
        <div className="clinic-emergency-note"><ShieldCheck size={17}/><p><b>Need emergency care?</b> Contact your local emergency services. The online clinic portal is for routine campus visits and health information.</p></div>
      </main>
      <footer className="clinic-home-footer"><Link to="/" className="clinic-footer-brand"><Activity size={19}/> Campus Clinic</Link><span>Care for your campus community</span><div><Link to="/doctors">Care team</Link><Link to="/pharmacy">Pharmacy</Link><Link to="/contact">Contact</Link></div><small>© {new Date().getFullYear()} Campus Health Services</small></footer>
    </div>
  );
}

