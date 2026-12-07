import { ArrowUpRight, HeartPulse } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import './SupportBubble.css';

export default function SupportBubble() {
  const { pathname } = useLocation();
  if (pathname !== '/') return null;
  return <Link className="support-bubble" to="/contact" aria-label="Contact clinic support" title="Contact clinic support"><span className="support-bubble-halo"/><HeartPulse size={22}/><span className="support-bubble-tooltip">Clinic support <ArrowUpRight size={13}/></span></Link>;
}
