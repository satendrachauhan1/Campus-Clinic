import { useEffect, useState } from 'react';
import { Stethoscope } from 'lucide-react';

export default function DoctorPhoto({ src, name, className = 'home-doctor-photo' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return <div className={`${className} home-doctor-photo-placeholder`} aria-label={`${name || 'Doctor'} profile photo unavailable`}><Stethoscope size={30} aria-hidden="true"/></div>;
  return <img className={className} src={src} alt={`${name || 'Clinic doctor'} profile`} loading="lazy" onError={() => setFailed(true)}/>;
}
