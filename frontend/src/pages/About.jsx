import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, CalendarCheck, ClipboardCheck, HeartPulse, ShieldCheck, Stethoscope, UsersRound } from 'lucide-react';
import PublicHeader from '../components/PublicHeader';
import useScrollMotion from '../hooks/useScrollMotion';
import './Home.css';
import './About.css';

const roles = [
  { Icon: CalendarCheck, title: 'Students', text: 'Find campus clinicians, request a suitable appointment, and keep visit details and follow-ups together.' },
  { Icon: Stethoscope, title: 'Clinicians', text: 'Review the day’s schedule, manage appointment requests, and document care and next steps.' },
  { Icon: ShieldCheck, title: 'Clinic administrators', text: 'Coordinate staff, clinic locations, opening hours, notices, and appointment operations.' },
];

export default function About() {
  const scrollMotionRef = useRef(null);
  useScrollMotion(scrollMotionRef);
  return <main ref={scrollMotionRef} className="home-wrapper about-page">
    <PublicHeader />

    <section className="about-hero"><div className="about-hero-inner">
      <div className="about-hero-copy"><span className="about-eyebrow"><HeartPulse size={15}/> CARE, CONNECTED</span><h1>Campus healthcare,<br/><span>made easier to navigate.</span></h1><p>Campus Clinic brings appointment access and clinic coordination into one clear, secure place for students and care teams.</p><div className="about-hero-actions"><Link to="/doctors" className="btn btn-primary">Meet the care team <ArrowRight size={16}/></Link><Link to="/contact" className="btn btn-outline">Contact the clinic</Link></div></div>
      <div className="about-hero-visual" aria-hidden="true"><div className="about-visual-orbit orbit-a"/><div className="about-visual-orbit orbit-b"/><div className="about-visual-card"><span><Activity size={30}/></span><div><strong>Care starts here</strong><small>One campus clinic space</small></div><div className="about-visual-check"><ShieldCheck size={18}/></div></div><div className="about-visual-float float-one"><CalendarCheck size={18}/><span>Appointments</span></div><div className="about-visual-float float-two"><UsersRound size={18}/><span>Care teams</span></div></div>
    </div></section>

    <section className="about-purpose"><div className="about-section-heading"><span>ONE CONNECTED EXPERIENCE</span><h2>Designed around the people who use the clinic</h2><p>Each portal focuses on the next useful step, so patients and clinic teams can spend less time coordinating and more time focused on care.</p></div><div className="about-role-grid">{roles.map(({ Icon, title, text }, index) => <article className="about-role-card" key={title} style={{ '--about-delay': `${index * 80}ms` }}><span className="about-role-icon"><Icon size={21}/></span><small>0{index + 1} · PORTAL</small><h3>{title}</h3><p>{text}</p></article>)}</div></section>

    <section className="about-principles"><div className="about-principles-card"><span className="about-principles-icon"><ClipboardCheck size={23}/></span><div><span className="about-eyebrow">BUILT FOR CLINIC COORDINATION</span><h2>Clear schedules. Thoughtful follow-up. A calmer clinic experience.</h2><p>Appointment status, availability, and care notes stay organized by role, with account access and patient information handled through protected clinic workflows.</p></div><Link to="/contact" aria-label="Contact Campus Clinic"><ArrowRight size={20}/></Link></div></section>

    <footer className="home-footer">Campus Clinic · Care for your campus community</footer>
  </main>;
}
