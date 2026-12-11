import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, ContactRound, Home as HomeIcon, Info, Menu, MoreHorizontal, Pill, ShieldCheck, Stethoscope, UserPlus, UserRound, X } from 'lucide-react';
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
  const [moreOpen, setMoreOpen] = useState(false);
  const [selectedPortal, setSelectedPortal] = useState('student');
  const navigationRef = useRef(null);
  const mobileMoreButtonRef = useRef(null);
  const mobileMoreSheetRef = useRef(null);
  const [indicatorStyle, setIndicatorStyle] = useState(null);

  useEffect(() => {
    document.documentElement.classList.add('has-public-mobile-nav');
    return () => document.documentElement.classList.remove('has-public-mobile-nav');
  }, []);

  useEffect(() => {
    setMoreOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return undefined;
    mobileMoreSheetRef.current?.querySelector('a,button')?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
        mobileMoreButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [moreOpen]);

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
        <span className="public-site-brand-label">Campus Clinic</span>
      </Link>
      <button className="public-site-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button>
      <nav ref={navigationRef} className={`public-site-navigation${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        <span className="public-site-nav-indicator" aria-hidden="true" style={indicatorStyle || undefined}/>
        {LINKS.map(({ to, label }) => {
          const active = location.pathname === to;
          return <Link key={to} to={to} onClick={() => setMenuOpen(false)} className={active ? 'is-active' : ''}>{label}</Link>;
        })}
      </nav>
      <div className="public-site-actions">
        <ThemeSwitch className="public-header-theme" />
        {user ? <Link to={`/${user.role}/dashboard`} className="public-site-cta">My portal <ArrowRight size={15}/></Link> : <>
          <button type="button" className="public-site-login" onClick={() => setPortalOpen(true)}><span>Sign in</span></button>
          <Link to="/register" className="public-site-cta">Register here <ArrowRight size={15}/></Link>
        </>}
      </div>
      <nav className="public-mobile-dock" aria-label="Main navigation">
      {[
        { to: '/', label: 'Home', Icon: HomeIcon },
        { to: '/doctors', label: 'Doctors', Icon: Stethoscope },
        { to: '/pharmacy', label: 'Pharmacy', Icon: Pill },
      ].map(({ to, label, Icon }) => {
        const active = location.pathname === to;
        return <Link key={to} to={to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
          <Icon size={19} aria-hidden="true"/><span>{label}</span>
        </Link>;
      })}
      <button ref={mobileMoreButtonRef} type="button" className={moreOpen || ['/about', '/contact'].includes(location.pathname) ? 'active' : ''} aria-expanded={moreOpen} aria-controls="public-mobile-more" onClick={() => setMoreOpen((open) => !open)}>
        {moreOpen ? <X size={19} aria-hidden="true"/> : <MoreHorizontal size={19} aria-hidden="true"/>}<span>More</span>
      </button>
      </nav>
    </header>
    {moreOpen && <>
      <button type="button" className="public-mobile-more-backdrop" aria-label="Close more menu" onClick={() => setMoreOpen(false)}/>
      <section ref={mobileMoreSheetRef} className="public-mobile-more-sheet" id="public-mobile-more" role="dialog" aria-modal="true" aria-labelledby="public-mobile-more-title">
        <div className="public-mobile-sheet-handle" aria-hidden="true"/>
        <h2 id="public-mobile-more-title">More</h2>
        <div className="public-mobile-more-links">
          <Link to="/about"><Info size={18}/><span>About the clinic</span><ArrowRight size={15}/></Link>
          <Link to="/contact"><ContactRound size={18}/><span>Contact and clinic hours</span><ArrowRight size={15}/></Link>
          {user ? <Link to={`/${user.role}/dashboard`}><UserRound size={18}/><span>My portal</span><ArrowRight size={15}/></Link> : <>
            <button type="button" onClick={() => { setMoreOpen(false); setPortalOpen(true); }}><UserRound size={18}/><span>Sign in to a portal</span><ArrowRight size={15}/></button>
            <Link to="/register"><UserPlus size={18}/><span>Create an account</span><ArrowRight size={15}/></Link>
          </>}
        </div>
      </section>
    </>}
    {portalOpen && <ModalPortal><div className="feedback-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPortalOpen(false); }}><section className="feedback-dialog portal-dialog" role="dialog" aria-modal="true" aria-labelledby="portal-prompt-title"><h2 id="portal-prompt-title">Choose your portal</h2><p>Select your account type to continue to sign in.</p><div className="portal-card-grid">{PORTALS.map(({ id, label, Icon, detail }) => <button key={id} type="button" autoFocus={id === selectedPortal} aria-pressed={selectedPortal === id} className={`portal-choice-card ${selectedPortal === id ? 'selected' : ''}`} onClick={() => setSelectedPortal(id)}><span className="portal-choice-icon"><Icon size={25}/></span><strong>{label}</strong><small>{detail}</small></button>)}</div><div className="portal-dialog-actions"><button type="button" className="btn btn-outline" onClick={() => setPortalOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={() => navigate(`/login?portal=${selectedPortal}`)}>Continue</button></div></section></div></ModalPortal>}
    </>
  );
}
