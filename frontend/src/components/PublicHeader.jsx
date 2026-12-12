import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Home as HomeIcon, Info, Menu, Pill, Phone, ShieldCheck, Stethoscope, UserRound, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeSwitch from './ThemeSwitch';
import ModalPortal from './ModalPortal';
import './PublicHeader.css';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/doctors', label: 'Doctors' },
  { to: '/pharmacy', label: 'Pharmacy' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

let previousPublicPath = '/';

const PORTALS = [
  { id: 'student', label: 'Student', Icon: UserRound, detail: 'Book and manage visits' },
  { id: 'doctor', label: 'Doctor', Icon: Stethoscope, detail: 'Manage clinic visits' },
  { id: 'admin', label: 'Admin', Icon: ShieldCheck, detail: 'Oversee the clinic' },
];

export default function PublicHeader() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [selectedPortal, setSelectedPortal] = useState('student');
  const navigationRef = useRef(null);
  const [indicatorStyle, setIndicatorStyle] = useState(null);

  useEffect(() => {
    document.documentElement.classList.add('has-public-mobile-nav');
    return () => document.documentElement.classList.remove('has-public-mobile-nav');
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useLayoutEffect(() => {
    const navigation = navigationRef.current;
    if (!navigation) return undefined;

    const getIndicatorStyle = (link) => {
      if (!link) return null;
      const navigationRect = navigation.getBoundingClientRect();
      const linkRect = link.getBoundingClientRect();
      return {
        width: `${linkRect.width}px`,
        height: `${linkRect.height}px`,
        transform: `translate(${linkRect.left - navigationRect.left - navigation.clientLeft}px, ${linkRect.top - navigationRect.top - navigation.clientTop}px)`,
      };
    };

    const updateIndicator = () => {
      if (window.matchMedia('(max-width: 880px)').matches) {
        setIndicatorStyle(null);
        return;
      }

      const activeLink = navigation.querySelector('.is-active');
      setIndicatorStyle(getIndicatorStyle(activeLink));
    };

    const previousLink = Array.from(navigation.querySelectorAll('a'))
      .find((link) => link.pathname === previousPublicPath);
    let animationFrame;
    if (previousPublicPath !== location.pathname && previousLink && !window.matchMedia('(max-width: 880px)').matches) {
      setIndicatorStyle(getIndicatorStyle(previousLink));
      animationFrame = window.requestAnimationFrame(() => {
        updateIndicator();
        previousPublicPath = location.pathname;
      });
    } else {
      updateIndicator();
      animationFrame = window.requestAnimationFrame(() => { previousPublicPath = location.pathname; });
    }
    window.addEventListener('resize', updateIndicator);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener('resize', updateIndicator);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!portalOpen) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') setPortalOpen(false); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [portalOpen]);
  return (
    <>
    <header className="public-site-header">
      <Link to="/" className="public-site-brand" aria-label="Atria Institute of Technology Campus Clinic home">
        <img className="public-site-logo" src="/images/atria-logo.png" alt="Atria Institute of Technology" />
        <span className="public-site-brand-copy"><strong className="public-site-brand-label">Campus Clinic</strong>{location.pathname !== '/' && <small className="public-site-brand-tagline">Your Health. Our Campus.</small>}</span>
      </Link>
      <button className="public-site-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button>
      <nav ref={navigationRef} className={`public-site-navigation${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        <span className="public-site-nav-indicator" aria-hidden="true" style={indicatorStyle || undefined}/>
        {LINKS.map(({ to, label }) => {
          const active = location.pathname === to;
          return <Link key={to} to={to} onClick={() => setMenuOpen(false)} className={active ? 'is-active' : ''}>{label}</Link>;
        })}
      </nav>
      <div className={`public-site-actions${user ? ' is-authenticated' : ''}`}>
        <ThemeSwitch className="public-header-theme" />
        {user && <Link to={`/${user.role}/dashboard`} className="public-site-portal">My portal</Link>}
        <button type="button" className="public-site-login" onClick={() => window.matchMedia('(max-width: 880px)').matches ? navigate('/login') : setPortalOpen(true)}><span>Sign in</span></button>
        <Link to="/register" className="public-site-cta"><span className="public-register-desktop">Register here</span><span className="public-register-mobile">Register</span><ArrowRight size={15}/></Link>
      </div>
    </header>
    {typeof document !== 'undefined' && createPortal(<nav className="public-mobile-dock" aria-label="Main navigation">
      {[
        { to: '/', label: 'Home', Icon: HomeIcon },
        { to: '/doctors', label: 'Doctors', Icon: Stethoscope },
        { to: '/pharmacy', label: 'Pharmacy', Icon: Pill },
        { to: '/about', label: 'About', Icon: Info },
        { to: '/contact', label: 'Contact', Icon: Phone },
      ].map(({ to, label, Icon }) => {
        const active = location.pathname === to;
        return <Link key={to} to={to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
          <Icon size={19} aria-hidden="true"/><span>{label}</span>
        </Link>;
      })}
    </nav>, document.body)}
    {portalOpen && <ModalPortal><div className="feedback-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPortalOpen(false); }}><section className="feedback-dialog portal-dialog" role="dialog" aria-modal="true" aria-labelledby="portal-prompt-title"><h2 id="portal-prompt-title">Choose your portal</h2><p>Select your account type to continue to sign in.</p><div className="portal-card-grid">{PORTALS.map(({ id, label, Icon, detail }) => <button key={id} type="button" autoFocus={id === selectedPortal} aria-pressed={selectedPortal === id} className={`portal-choice-card ${selectedPortal === id ? 'selected' : ''}`} onClick={() => setSelectedPortal(id)}><span className="portal-choice-icon"><Icon size={25}/></span><strong>{label}</strong><small>{detail}</small></button>)}</div><div className="portal-dialog-actions"><button type="button" className="btn btn-outline" onClick={() => setPortalOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={() => navigate(`/login?portal=${selectedPortal}`)}>Continue</button></div></section></div></ModalPortal>}
    </>
  );
}
