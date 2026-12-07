import { ArrowRight, HeartPulse, Pill, ShieldCheck, Sparkles } from 'lucide-react';
import PublicHeader from '../components/PublicHeader';
import PharmacyStore from '../components/PharmacyStore';
import './Home.css';
import './PharmacyPage.css';

export default function Pharmacy() {
  return <main className="home-wrapper pharmacy-directory-page">
    <PublicHeader />
    <section className="pharmacy-directory-hero">
      <div className="pharmacy-directory-copy">
        <span className="pharmacy-eyebrow"><Sparkles size={15}/> CAMPUS PHARMACY REFERENCE</span>
        <h1>Medicine information,<br/><span>all in one place.</span></h1>
        <p>Search the full essential-medicines reference by name, listed indication, care area, or formulation. Open a medicine to see its source-listed details.</p>
        <div className="pharmacy-directory-meta"><span><ShieldCheck size={16}/> Generic reference catalogue</span><span>Information for clinician conversations</span></div>
        <a className="pharmacy-directory-cta" href="#pharmacy-catalog">Browse the catalogue <ArrowRight size={16}/></a>
      </div>
      <div className="pharmacy-directory-visual" aria-hidden="true"><div className="pharmacy-directory-orbit orbit-a"/><div className="pharmacy-directory-orbit orbit-b"/><div className="pharmacy-directory-pill"><Pill size={44}/></div><span className="pharmacy-directory-float"><HeartPulse size={19}/> Learn with care</span></div>
    </section>
    <PharmacyStore fullPage />
  </main>;
}
