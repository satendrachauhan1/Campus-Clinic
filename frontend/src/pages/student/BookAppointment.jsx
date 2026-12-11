import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Stethoscope, Clock, MapPin, Building2, CheckCircle2, CalendarDays } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import FormDisclosure from '../../components/FormDisclosure';
import DoctorDatePicker from '../../components/DoctorDatePicker';
import { getStaffDisplayName } from '../../utils/staffTitle';
import { weekdayForDate } from '../../utils/doctorSchedule';
import './BookAppointment.css';

const localDateString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const displayDate = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

export default function BookAppointment() {
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [appointmentDate, setAppointmentDate] = useState(() => localDateString(new Date()));
  const [bookedSlots, setBookedSlots] = useState([]);
  const [dateTimeSlots, setDateTimeSlots] = useState([]);
  const [pastSlots, setPastSlots] = useState([]);
  const [unavailableSlots, setUnavailableSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reason, setReason] = useState('');
  const [specializationSearch, setSpecializationSearch] = useState('');
  const [availabilityDay, setAvailabilityDay] = useState('Any day');
  const [clinicFilter, setClinicFilter] = useState('all');
  const [waitlistMessage, setWaitlistMessage] = useState('');
  const [appointmentType, setAppointmentType] = useState('Consultation');
  const [resources, setResources] = useState([]);
  const [selectedResources, setSelectedResources] = useState([]);
  const [closureReason, setClosureReason] = useState('');

  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotAvailabilityError, setSlotAvailabilityError] = useState('');
  const [slotRefreshKey, setSlotRefreshKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const symptom = searchParams.get('symptom');
  const requestedDoctorId = searchParams.get('doctor');
  const todayStr = localDateString(new Date());
  const doctorUnavailableOnDate = Boolean(
    selectedDoctor &&
    appointmentDate &&
    (!selectedDoctor.availableDays?.includes(weekdayForDate(appointmentDate)) ||
      selectedDoctor.unavailableDates?.includes(appointmentDate))
  );
  const doctorPausedToday = Boolean(
    selectedDoctor &&
    appointmentDate === todayStr &&
    selectedDoctor.isPausedToday &&
    (!selectedDoctor.pauseDate || selectedDoctor.pauseDate === appointmentDate)
  );
  const openSlots = dateTimeSlots.filter((slot) => (
    !bookedSlots.includes(slot) && !pastSlots.includes(slot) && !unavailableSlots.includes(slot) && !closureReason
  ));
  const emptyAvailabilityTitle = appointmentDate === todayStr
    ? 'No slots available today'
    : `No slots available on ${displayDate(appointmentDate)}`;

  useEffect(() => {
    if (symptom) setReason(symptom);
  }, [symptom]);

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const { data } = await axiosInstance.get('/doctors');
        setDoctors(data.doctors);
        if (data.doctors.length > 0) {
          setSelectedDoctor(data.doctors.find((doctor) => doctor._id === requestedDoctorId) || data.doctors[0]);
        }
      } catch (err) {
        setError('Failed to load clinic doctors.');
      } finally {
        setLoadingDoctors(false);
      }
    };
    fetchDoctors();
  }, [requestedDoctorId]);

  useEffect(() => {
    const hasDraft = Boolean(selectedSlot || reason.trim());
    if (!hasDraft) return undefined;
    const warnBeforeLeave = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warnBeforeLeave);
    return () => window.removeEventListener('beforeunload', warnBeforeLeave);
  }, [selectedSlot, reason]);

  useEffect(() => {
    if (!selectedDoctor || !appointmentDate) return;

    setSelectedSlot('');
    setBookedSlots([]);
    setDateTimeSlots([]);
    setPastSlots([]);
    setUnavailableSlots([]);
    setSlotAvailabilityError('');
    if (doctorUnavailableOnDate) {
      setLoadingSlots(false);
      return;
    }

    let active = true;
    const fetchBookedSlots = async () => {
      try {
        const { data } = await axiosInstance.get(
          `/appointments/booked-slots?doctorId=${selectedDoctor._id}&date=${appointmentDate}`
        );
        if (active) {
          setClosureReason(data.closure?.reason || '');
          const nextBookedSlots = data.bookedSlots || [];
          const nextPastSlots = data.pastSlots || [];
          setBookedSlots(nextBookedSlots);
          setDateTimeSlots(data.timeSlots || []);
          setPastSlots(nextPastSlots);
          setUnavailableSlots(data.unavailableSlots || []);
          setSelectedDoctor((doctor) => doctor?._id === selectedDoctor._id && doctor.isPausedToday !== data.isPausedToday
            ? { ...doctor, isPausedToday: data.isPausedToday, pauseDate: data.isPausedToday ? appointmentDate : null }
            : doctor);
          setSlotAvailabilityError('');
          setSelectedSlot((slot) => nextBookedSlots.includes(slot) || nextPastSlots.includes(slot) || (data.unavailableSlots || []).includes(slot) ? '' : slot);
        }
      } catch (err) {
        if (active) setSlotAvailabilityError(err.response?.data?.message || 'Could not verify live slot availability. Please try again.');
      }
    };
    setLoadingSlots(true);
    fetchBookedSlots().finally(() => { if (active) setLoadingSlots(false); });
    const refreshInterval = window.setInterval(fetchBookedSlots, 60_000);
    return () => { active = false; window.clearInterval(refreshInterval); };
  }, [selectedDoctor, appointmentDate, doctorUnavailableOnDate, slotRefreshKey]);

  useEffect(() => {
    axiosInstance.get('/appointments/resources').then(({ data }) => setResources(data.resources || [])).catch(() => setResources([]));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDoctor || !selectedSlot || doctorUnavailableOnDate || doctorPausedToday) {
      setError('Please select a doctor available on this date and an open time slot.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const { data } = await axiosInstance.post('/appointments', {
        doctorId: selectedDoctor._id,
        appointmentDate,
        timeSlot: selectedSlot,
        reason,
        appointmentType,
        resourceIds: selectedResources,
      });
      navigate('/student/history', { state: { bookingEmailNotifications: data.emailNotifications } });
    } catch (err) {
      setError(err.response?.data?.message || 'Booking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const joinWaitlist = async (slot) => {
    setWaitlistMessage('');
    try {
      await axiosInstance.post('/appointments/waitlist', { doctorId: selectedDoctor._id, appointmentDate, timeSlot: slot, reason });
      setWaitlistMessage(`You joined the waitlist for ${slot}. We’ll email you if it opens.`);
    } catch (err) { setWaitlistMessage(err.response?.data?.message || 'Could not join the waitlist.'); }
  };

  const clinics = [...new Map(doctors.filter((doc) => doc.clinic?._id).map((doc) => [doc.clinic._id, doc.clinic])).values()];
  const visibleDoctors = doctors.filter((doc) => doc.specialization.toLowerCase().includes(specializationSearch.toLowerCase()) && (availabilityDay === 'Any day' || doc.availableDays?.includes(availabilityDay)) && (clinicFilter === 'all' || doc.clinic?._id === clinicFilter));
  const currentBookingStep = !selectedDoctor ? 1 : !selectedSlot ? 2 : reason.trim() ? 4 : 3;

  if (loadingDoctors) {
    return <p style={{ color: 'var(--text-muted)' }}>Loading available clinic doctors...</p>;
  }

  return (
    <div className="booking-page">
      <header className="page-header booking-page-header">
        <div>
          <span className="booking-eyebrow">CAMPUS CLINIC · ONLINE BOOKING</span>
          <h1>Book a clinic appointment</h1>
          <p>Choose your clinic, clinician, and a time that works for you.</p>
        </div>
        <div className="booking-secure-note"><CheckCircle2 size={17}/><span>Appointments are confirmed by the clinic</span></div>
      </header>

      {closureReason && <div role="status" className="booking-alert">{closureReason}. Please choose another date.</div>}
      {error && <div role="alert" className="booking-alert error">{error}</div>}

      {doctors.length === 0 ? (
        <div className="card booking-empty-state">
          <Stethoscope size={26}/>
          <h2>No clinicians available</h2>
          <p>Ask your clinic administrator to add staff profiles before booking.</p>
        </div>
      ) : (
        <FormDisclosure label="Start booking" className="booking-form-disclosure">
          <form onSubmit={handleSubmit} className="booking-form">
            <ol className="booking-progress" aria-label="Appointment booking steps">
              <li className={currentBookingStep === 1 ? 'active' : currentBookingStep > 1 ? 'complete' : ''} aria-current={currentBookingStep === 1 ? 'step' : undefined}><span>1</span>Clinician</li>
              <li className={currentBookingStep === 2 ? 'active' : currentBookingStep > 2 ? 'complete' : ''} aria-current={currentBookingStep === 2 ? 'step' : undefined}><span>2</span>Date &amp; time</li>
              <li className={currentBookingStep === 3 ? 'active' : currentBookingStep > 3 ? 'complete' : ''} aria-current={currentBookingStep === 3 ? 'step' : undefined}><span>3</span>Visit details</li>
            </ol>

            <div className="booking-step-grid">
              <section id="doctors" className="card booking-step-card booking-step-clinician" aria-labelledby="booking-clinician-title">
                <div className="booking-step-heading">
                  <span className="booking-step-number">01</span>
                  <div><h2 id="booking-clinician-title">Choose a clinician</h2><p>Start by selecting the clinic and clinician for your visit.</p></div>
                </div>
                <div className="booking-filters">
                  {clinics.length > 0 && <label>Clinic location<select value={clinicFilter} onChange={(event) => { const nextClinic = event.target.value; setClinicFilter(nextClinic); const nextDoctor = doctors.find((doctor) => nextClinic === 'all' || doctor.clinic?._id === nextClinic); setSelectedDoctor(nextDoctor || null); }}><option value="all">All clinic locations</option>{clinics.map((clinic) => <option key={clinic._id} value={clinic._id}>{clinic.name}{clinic.location ? ` · ${clinic.location}` : ''}</option>)}</select></label>}
                  <label>Specialty<input type="search" value={specializationSearch} onChange={(event) => setSpecializationSearch(event.target.value)} placeholder="Search specialties"/></label>
                  <label>Available day<select value={availabilityDay} onChange={(event) => setAvailabilityDay(event.target.value)}>{['Any day', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => <option key={day}>{day}</option>)}</select></label>
                </div>
                <div className="book-doctor-grid">
                  {visibleDoctors.map((doctor) => {
                    const isSelected = selectedDoctor?._id === doctor._id;
                    return <button type="button" aria-pressed={isSelected} className={`booking-doctor-card ${isSelected ? 'selected' : ''}`} key={doctor._id} onClick={() => setSelectedDoctor(doctor)}>
                      <span className="booking-doctor-icon"><Stethoscope size={19}/></span>
                      <span className="booking-doctor-name">{getStaffDisplayName(doctor)}</span>
                      <span className="booking-doctor-specialty">{doctor.specialization}</span>
                      <span className="booking-doctor-meta booking-doctor-days"><CalendarDays size={14}/>{doctor.availableDays?.length ? `Available: ${doctor.availableDays.join(', ')}` : 'Schedule not set'}</span>
                      <span className="booking-doctor-meta"><Building2 size={14}/>{doctor.clinic?.name || 'Main clinic'}</span>
                      <span className="booking-doctor-meta"><MapPin size={14}/>{doctor.roomNumber || 'Room not set'}</span>
                    </button>;
                  })}
                </div>
                {visibleDoctors.length === 0 && <p className="booking-empty-inline" role="status">No clinicians match those filters.</p>}
              </section>

              <section className="card booking-step-card" aria-labelledby="booking-time-title">
                <div className="booking-step-heading">
                  <span className="booking-step-number">02</span>
                  <div><h2 id="booking-time-title">Select date &amp; time</h2><p>Choose an open appointment slot.</p></div>
                </div>
                {selectedDoctor && <div className="booking-selected-clinician"><CheckCircle2 size={16}/><span>{getStaffDisplayName(selectedDoctor)} · {selectedDoctor.clinic?.name || 'Main clinic'}</span></div>}
                <label className="booking-field-label" htmlFor="appointment-date">Appointment date</label>
                <DoctorDatePicker id="appointment-date" ariaLabel="Appointment date" minDate={todayStr} value={appointmentDate} onChange={setAppointmentDate} availableDays={selectedDoctor?.availableDays || []} unavailableDates={selectedDoctor?.unavailableDates || []}/>

                {doctorPausedToday || doctorUnavailableOnDate ? (
                  <div className="booking-slot-empty booking-slot-empty-standalone" role="status" aria-live="polite"><span className="booking-slot-empty-icon"><Clock size={19}/></span><div><strong>{doctorUnavailableOnDate ? `${getStaffDisplayName(selectedDoctor, 'This clinician')} is not available on ${weekdayForDate(appointmentDate)}.` : emptyAvailabilityTitle}</strong><p>{doctorUnavailableOnDate ? 'Please choose another available date.' : 'The clinician has paused the remaining appointments for today.'}</p></div></div>
                ) : (
                  <div className="booking-availability">
                    <div className="booking-availability-heading"><Clock size={16}/><strong>Available times</strong>{loadingSlots ? <span>Checking…</span> : <span className={`booking-open-slot-count${openSlots.length ? ' has-open-slots' : ''}`}>{openSlots.length} {openSlots.length === 1 ? 'slot' : 'slots'} available</span>}</div>
                    {loadingSlots ? <p className="booking-empty-inline" role="status">Checking live availability…</p> : slotAvailabilityError ? (
                      <p role="alert" className="booking-error-inline">{slotAvailabilityError} <button type="button" className="btn btn-outline" onClick={() => setSlotRefreshKey((key) => key + 1)}>Try again</button></p>
                    ) : (
                      <div className="booking-slot-grid">
                        {dateTimeSlots.map((slot) => {
                          const isBooked = bookedSlots.includes(slot);
                          const isPast = pastSlots.includes(slot);
                          const isOutsideHours = unavailableSlots.includes(slot);
                          const isChosen = selectedSlot === slot;
                          const isUnavailable = isBooked || isPast || isOutsideHours;
                          const status = closureReason ? 'Clinic closed' : isBooked ? 'Booked' : isPast ? 'Past' : isOutsideHours ? 'Outside clinic hours' : 'Available';
                          return <div className={`booking-slot-option${isUnavailable ? ' unavailable' : ''}`} key={slot}>
                            <button type="button" className={`booking-slot ${isChosen ? 'selected' : ''}`} disabled={isUnavailable} onClick={() => setSelectedSlot(slot)} aria-pressed={isChosen} aria-label={`${slot}: ${status}`} title={status}><span className={`booking-slot-time${isUnavailable ? ' crossed' : ''}`}>{slot}</span>{isUnavailable && !isPast && <span className="booking-slot-status">{status}</span>}</button>
                            {isBooked && !closureReason && <button type="button" className="booking-waitlist-button" onClick={() => joinWaitlist(slot)}>Join waitlist</button>}
                          </div>;
                        })}
                        {!openSlots.length && <div className="booking-slot-empty" role="status" aria-live="polite"><span className="booking-slot-empty-icon"><Clock size={19}/></span><div><strong>{emptyAvailabilityTitle}</strong><p>{doctorPausedToday ? 'The clinician has paused the remaining appointments for today.' : closureReason || (dateTimeSlots.length ? 'All listed appointment times have passed or are already unavailable.' : 'This clinician has no appointment times scheduled for this day.')}</p></div></div>}
                        {dateTimeSlots.some((slot) => bookedSlots.includes(slot) || pastSlots.includes(slot) || unavailableSlots.includes(slot)) && <p className="booking-slot-legend">Crossed-out times are already booked or have passed.</p>}
                      </div>
                    )}
                    {waitlistMessage && <p className="booking-success-inline" role="status">{waitlistMessage}</p>}
                  </div>
                )}
              </section>

              <section className="card booking-step-card booking-step-details" aria-labelledby="booking-details-title">
                <div className="booking-step-heading">
                  <span className="booking-step-number">03</span>
                  <div><h2 id="booking-details-title">Visit details</h2><p>Tell the clinician what you need help with.</p></div>
                </div>
                <label className="booking-field-label" htmlFor="appointment-type">Appointment type</label>
                <select id="appointment-type" className="booking-control" value={appointmentType} onChange={(event) => setAppointmentType(event.target.value)}>
                  <option value="Consultation">Consultation · 30 minutes</option>
                  <option value="Follow-up">Follow-up · 20 minutes</option>
                  <option value="Vaccination">Vaccination · 20 minutes</option>
                  <option value="Wound care">Wound care · 30 minutes</option>
                  <option value="Counseling">Counseling · 45 minutes</option>
                </select>
                <label className="booking-field-label" htmlFor="visit-reason">Reason for visit</label>
                <textarea id="visit-reason" className="booking-control booking-reason" rows={4} required value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Briefly describe your symptoms or reason for consultation…"/>
                {resources.some((item) => ['Room', 'Equipment'].includes(item.kind)) && <fieldset className="booking-resource-options"><legend>Room or equipment requests <span>(optional)</span></legend>{resources.filter((item) => ['Room', 'Equipment'].includes(item.kind) && (!item.clinic || item.clinic._id === selectedDoctor?.clinic?._id)).map((resource) => <label key={resource._id}><input type="checkbox" checked={selectedResources.includes(resource._id)} onChange={() => setSelectedResources((current) => current.includes(resource._id) ? current.filter((id) => id !== resource._id) : [...current, resource._id])}/>{resource.name} <span>{resource.kind}</span></label>)}</fieldset>}
                <p className="booking-emergency-note" role="note">For severe or life-threatening symptoms, use your local emergency service. Online booking is not an emergency service.</p>
                <div className="booking-submit-row">
                  <span>{selectedSlot ? `Selected: ${appointmentDate} · ${selectedSlot}` : 'Select an open time to continue'}</span>
                  <button type="submit" disabled={submitting || !selectedSlot || Boolean(closureReason)} className="btn btn-primary">{submitting ? 'Confirming…' : 'Confirm appointment'}</button>
                </div>
              </section>
            </div>
          </form>
        </FormDisclosure>
      )}
    </div>
  );
}
