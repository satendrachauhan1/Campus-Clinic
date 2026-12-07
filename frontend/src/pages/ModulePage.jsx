import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, CalendarCheck, ClipboardList, Stethoscope, ShieldCheck, UsersRound, Clock3, BarChart3 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PublicHeader from '../components/PublicHeader';
import './Home.css';

const modules = {
  student: {
    title: 'Student Health Portal',
    intro: 'Arrange clinic visits around your campus schedule and keep appointment information easy to find.',
    icon: UsersRound,
    action: 'Create a student account',
    actionPath: '/register',
    features: [
      ['Find a doctor', 'Browse clinic doctors by specialty and available day, then review their clinic room and appointment slots.'],
      ['Manage appointments', 'Request an open time, reschedule or cancel a visit, or join a waitlist for a booked slot.'],
      ['Keep visit details handy', 'Download a calendar event, check in on appointment day, and review doctor notes and follow-up instructions.'],
    ],
  },
  doctor: {
    title: 'Doctor Consultation Desk',
    intro: 'Manage clinic availability and appointment requests from one doctor workspace.',
    icon: Stethoscope,
    action: 'Doctor sign in',
    actionPath: '/login',
    features: [
      ['Review the appointment queue', 'See student requests, filter appointments by status, and approve or update visits.'],
      ['Set clinic availability', 'Choose the days, time slots, and room details students see when booking.'],
      ['Record visit follow-up', 'Save consultation notes, share follow-up instructions, and mark completed visits or no-shows.'],
    ],
  },
  admin: {
    title: 'Clinic Admin Control',
    intro: 'Oversee clinic accounts, appointment records, and clinic activity reports.',
    icon: ShieldCheck,
    action: 'Administrator sign in',
    actionPath: '/login',
    features: [
      ['Manage clinic doctors', 'Create doctor accounts and activate or deactivate clinic profiles.'],
      ['Oversee appointments', 'Search appointment records, filter by status, and update appointment outcomes.'],
      ['Review clinic reports', 'See appointment totals by month, busiest date and time slots, cancellations, and no-shows.'],
    ],
  },
};

export default function ModulePage() {
  const { module } = useParams();
  const { user } = useAuth();
  const content = modules[module];
  if (!content) return <Navigate to="/" replace />;
  const Icon = content.icon;
  const actionPath = user ? `/${user.role}/dashboard` : content.actionPath;
  const actionLabel = user ? 'Open my dashboard' : content.action;

  return (
    <main className="home-wrapper module-page">
      <PublicHeader />
      <section className="module-hero">
        <div className="module-hero-content">
          <div className="hero-badge"><Icon size={16} /> Selected module</div>
          <h1 className="hero-title">{content.title}</h1>
          <p className="hero-subtitle">{content.intro}</p>
          <Link to={actionPath} className="btn btn-primary module-action">{actionLabel}<ArrowRight size={17} /></Link>
        </div>
      </section>
      <section className="home-section module-features" aria-labelledby="module-features-title">
        <div className="section-heading">
          <h2 id="module-features-title">What this module includes</h2>
          <p>Tools available in the {module} workspace.</p>
        </div>
        <div className="features-grid">
          {content.features.map(([title, description], index) => (
            <article className="card project-detail-card" key={title}>
              <div className="feature-icon-box">{index === 0 ? <CalendarCheck size={22} /> : index === 1 ? <ClipboardList size={22} /> : module === 'admin' ? <BarChart3 size={22} /> : <Clock3 size={22} />}</div>
              <h3>{title}</h3><p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="home-footer">Campus Clinic Appointments System</footer>
    </main>
  );
}
