import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertCircle, ArrowUpRight, CalendarCheck, CheckCircle2, Clock3,
  Headset, HeartPulse, Mail, MapPin, MessageCircle, Phone, Send, Sparkles,
} from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { FALLBACK_CLINIC } from '../utils/clinicLocations';
import FormDisclosure from '../components/FormDisclosure';
import PublicHeader from '../components/PublicHeader';
import useScrollMotion from '../hooks/useScrollMotion';
import './Home.css';
import './Contact.css';

export default function Contact() {
  const scrollMotionRef = useRef(null);
  useScrollMotion(scrollMotionRef);
  const [clinics, setClinics] = useState([]);
  const [closures, setClosures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', email: '', role: '', message: '' });
  const [selectedClinicId, setSelectedClinicId] = useState('fallback');
  const [feedback, setFeedback] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([axiosInstance.get('/doctors/clinics'), axiosInstance.get('/doctors/closures')])
      .then(([clinicResponse, closureResponse]) => {
        const data = clinicResponse.data;
        if (active && data.clinics?.length) { setClinics(data.clinics); setSelectedClinicId(data.clinics[0]._id); }
        if (active) setClosures(closureResponse.data.closures || []);
      })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const clinicList = clinics.length ? clinics : [{ ...FALLBACK_CLINIC, _id: 'fallback' }];
  const primaryClinic = clinicList[0];
  const mapQuery = encodeURIComponent([primaryClinic.location, primaryClinic.address].filter(Boolean).join(', ') || 'Anandnagar, Hebbal, Bengaluru');
  const mapsEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

  const submitMessage = async (event) => {
    event.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const { data } = await axiosInstance.post('/inquiries', { ...form, clinicId: selectedClinicId === 'fallback' ? '' : selectedClinicId });
      setFeedback({ type: data.notified === false ? 'warning' : 'success', text: data.message || 'Your inquiry was sent to the clinic team.' });
      setForm({ name: '', email: '', role: '', message: '' });
    } catch (error) {
      setFeedback({ type: 'error', text: error.response?.data?.message || 'We could not send your inquiry. Please try again.' });
    } finally { setSending(false); }
  };

  const telLink = (phone) => `tel:${String(phone || '').replace(/[^+\d]/g, '')}`;
  const whatsappLink = (number) => `https://wa.me/${String(number || '').replace(/\D/g, '')}`;

  return <main ref={scrollMotionRef} className="home-wrapper contact-page contact-redesign">
    <PublicHeader />

    <section className="contact-redesign-hero">
      <div className="contact-redesign-hero-inner">
        <div className="contact-redesign-copy">
          <span className="contact-redesign-eyebrow"><Mail size={15}/> CONTACT THE CLINIC</span>
          <h1>We’re here to help</h1>
          <p>Reach the campus clinic for appointment questions and general support.</p>
        </div>
        <div className="contact-sticker-board" aria-label="Clinic support, friendly help, and appointment booking">
          <Sparkles className="contact-sparkle sparkle-one" size={22}/><Sparkles className="contact-sparkle sparkle-two" size={18}/>
          <div className="contact-sticker help-sticker"><Headset size={31}/><strong>Help Desk</strong></div>
          <div className="contact-sticker heart-sticker"><HeartPulse size={30}/><strong>We love to help!</strong></div>
          <div className="contact-sticker book-sticker"><CalendarCheck size={28}/><strong>Book &amp; Ask</strong></div>
        </div>
      </div>
    </section>

    <section className="contact-redesign-main">
      <div className="contact-details-column">
        <div className="contact-redesign-section-heading"><span>GET IN TOUCH</span><h2>Clinic contact details</h2><p>Call, email, message, or find your campus clinic.</p></div>
        {loading && <p className="contact-redesign-loading" role="status">Loading clinic details…</p>}
        {clinicList.map((clinic) => <article className="contact-info-group" key={clinic._id || clinic.name}>
          <div className="contact-info-clinic-title"><span className="contact-clinic-logo"><Activity size={23}/></span><div><h3>{clinic.name}</h3><p>{clinic.location || 'Campus clinic'}</p></div></div>
          <div className="contact-info-list">
            {clinic.address && <div className="contact-info-item"><span className="contact-info-icon location-icon"><MapPin size={20}/></span><div><small>VISIT US</small><p>{clinic.address}</p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinic.address)}`}>Open in Google Maps <ArrowUpRight size={14}/></a></div></div>}
            {clinic.phone && <div className="contact-info-item"><span className="contact-info-icon phone-icon"><Phone size={19}/></span><div><small>CALL THE CLINIC</small><a className="contact-info-value" href={telLink(clinic.phone)}>{clinic.phone}</a></div></div>}
            {clinic.email && <div className="contact-info-item"><span className="contact-info-icon email-icon"><Mail size={19}/></span><div><small>EMAIL US</small><a className="contact-info-value" href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(clinic.email)}`}>{clinic.email}</a><a className="contact-info-sub-link" href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(clinic.email)}`}>Compose in Gmail</a></div></div>}
            {clinic.whatsapp && <div className="contact-info-item"><span className="contact-info-icon whatsapp-icon"><MessageCircle size={19}/></span><div><small>WHATSAPP</small><a className="contact-info-value" href={whatsappLink(clinic.whatsapp)}>{clinic.whatsapp}</a><a className="contact-info-sub-link" href={whatsappLink(clinic.whatsapp)}>Message on WhatsApp</a></div></div>}
            {clinic.hours && <div className="contact-info-item"><span className="contact-info-icon hours-icon"><Clock3 size={19}/></span><div><small>CLINIC HOURS</small><p className="contact-info-value">{clinic.hours}</p></div></div>}
          </div>
        </article>)}
        {closures.length > 0 && <section className="contact-info-group"><div className="contact-info-clinic-title"><span className="contact-clinic-logo"><CalendarCheck size={21}/></span><div><h3>Upcoming clinic closures</h3><p>Plan appointments around these dates.</p></div></div><div className="contact-info-list">{closures.map((closure) => <div className="contact-info-item" key={closure._id}><span className="contact-info-icon hours-icon"><CalendarCheck size={18}/></span><div><strong>{closure.date} · {closure.clinic?.name || 'All clinics'}</strong><p>{closure.reason}</p></div></div>)}</div></section>}
      </div>

      <aside className="contact-message-card">
        <div className="contact-message-heading"><span className="contact-form-icon"><Send size={18}/></span><div><h2>Send a message</h2><p>Your inquiry goes directly to the clinic team.</p></div></div>
        <FormDisclosure label="Write a contact message">
        <form className="contact-message-form" onSubmit={submitMessage}>
          <label>Your name<input required autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Enter your name"/></label>
          <label>Your campus email<input required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@campus.edu"/></label>
          <label>Your role<select required value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="" disabled>Select your role</option><option>Student</option><option>Doctor</option><option>Clinic staff</option><option>Other</option></select></label>
          <label>Clinic location<select required value={selectedClinicId} onChange={(event) => setSelectedClinicId(event.target.value)}>{clinicList.map((clinic) => <option key={clinic._id} value={clinic._id}>{clinic.name}{clinic.location ? ` · ${clinic.location}` : ''}</option>)}</select></label>
          <label className="contact-message-field">Message<textarea required rows={4} maxLength={2000} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="How can we help?"/></label>
          <button type="submit" className="contact-send-button" disabled={sending}>{sending ? 'Sending…' : <><Send size={16}/> Send message</>}</button>
          {feedback && <div className={`contact-form-feedback ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.type === 'success' ? <CheckCircle2 size={17}/> : <AlertCircle size={17}/>}<span>{feedback.text}</span></div>}
        </form>
        </FormDisclosure>
        <div className="contact-map-heading"><MapPin size={16}/><span>Find us in Anandnagar, Hebbal</span></div>
        <div className="contact-map-frame"><iframe title="Map showing Campus Clinic in Anandnagar, Hebbal, Bengaluru" src={mapsEmbedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade"/></div>
        <a className="contact-map-link" href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}>View larger map <ArrowUpRight size={14}/></a>
      </aside>
    </section>
    <footer className="home-footer">Campus Clinic · Care for your campus community</footer>
  </main>;
}
