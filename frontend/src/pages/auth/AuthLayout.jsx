import { Activity, CalendarCheck, HeartPulse, Plus, ShieldCheck, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import './Auth.css';

export default function AuthLayout({ children, className = '' }) {
  return (
    <main className={`auth-layout ${className}`}>
      <div className="auth-layout-glow auth-layout-glow-one" aria-hidden="true" />
      <div className="auth-layout-glow auth-layout-glow-two" aria-hidden="true" />
      <svg className="auth-backdrop-ecg" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="auth-ecg-gradient" x1="0" x2="1">
            <stop offset="0" stopColor="#6acbb9" />
            <stop offset=".52" stopColor="#45b9bc" />
            <stop offset="1" stopColor="#57afd0" />
          </linearGradient>
        </defs>
        <path d="M0 152h86l15-4 18-31 28 75 29-165 34 232 29-129 25 86 23-61 20-3h104l17-4 24-35 29 77 30-164 34 231 29-128 24 85 23-60 20-4h110l16-4 24-34 28 77 30-164 34 230 29-128 24 85 23-60 20-4h116l16-4 24-34 28 77 30-164 34 230 29-128 24 85 23-60 20-4h105" />
      </svg>
      <span className="auth-float-icon auth-float-icon-one" aria-hidden="true"><HeartPulse /></span>
      <span className="auth-float-icon auth-float-icon-two" aria-hidden="true"><Stethoscope /></span>
      <span className="auth-float-icon auth-float-icon-three" aria-hidden="true"><CalendarCheck /></span>

      <section className="auth-main-panel">
        <div className="auth-form-wrap">
          <div className="auth-card">
            <Link to="/" className="auth-brand-lockup" aria-label="Campus Clinic home">
              <span className="auth-brand-symbol"><Activity /><Plus className="auth-brand-plus" /></span>
              <span>Campus Clinic</span>
            </Link>
            {children}
            <p className="auth-privacy-note"><ShieldCheck size={14} /> Your account is protected by role-based access.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
