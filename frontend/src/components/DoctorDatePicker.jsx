import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import './DoctorDatePicker.css';

const parseDate = (value) => value ? new Date(`${value}T12:00:00Z`) : null;
const toIsoDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const formatDate = (value) => {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : 'Choose a date';
};
const weekday = (date) => date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

export default function DoctorDatePicker({ value, onChange, minDate, availableDays = [], unavailableDates = [], id, ariaLabel = 'Choose appointment date' }) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState('below');
  const [viewDate, setViewDate] = useState(() => parseDate(value) || parseDate(minDate) || new Date());
  const rootRef = useRef(null);
  const popoverRef = useRef(null);
  const year = viewDate.getUTCFullYear();
  const month = viewDate.getUTCMonth();
  const monthLabel = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const firstOffset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = useMemo(() => [...Array(firstOffset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)], [firstOffset, daysInMonth]);

  useEffect(() => {
    const selected = parseDate(value);
    if (selected) setViewDate(selected);
  }, [value]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !popoverRef.current || !rootRef.current) return;
    const triggerRect = rootRef.current.getBoundingClientRect();
    const popoverRect = popoverRef.current.getBoundingClientRect();
    const belowSpace = window.innerHeight - triggerRect.bottom - 9;
    const aboveSpace = triggerRect.top - 9;
    setPlacement(belowSpace < popoverRect.height && aboveSpace > belowSpace ? 'above' : 'below');
  }, [open, viewDate]);

  const moveMonth = (amount) => setViewDate((current) => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + amount, 1, 12)));
  const dayDisabled = (iso, date) => iso < minDate || !availableDays.includes(weekday(date)) || unavailableDates.includes(iso);

  return <div className="doctor-date-picker" ref={rootRef}>
    <button id={id} type="button" className="doctor-date-picker-trigger" aria-label={`${ariaLabel}: ${value ? formatDate(value) : 'not selected'}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
      <CalendarDays size={18}/><span>{formatDate(value)}</span><ChevronRight size={16} className="doctor-date-picker-trigger-arrow"/>
    </button>
    {open && <div ref={popoverRef} className={`doctor-date-picker-popover ${placement}`} role="dialog" aria-label="Choose an available appointment date">
      <div className="doctor-date-picker-month"><button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18}/></button><strong>{monthLabel}</strong><button type="button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18}/></button></div>
      <div className="doctor-date-picker-grid" role="grid" aria-label={monthLabel}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => <span className="doctor-date-picker-weekday" role="columnheader" key={name}>{name}</span>)}
        {cells.map((day, index) => {
          if (!day) return <span className="doctor-date-picker-blank" role="gridcell" key={`blank-${index}`}/>;
          const date = new Date(Date.UTC(year, month, day, 12));
          const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const disabled = dayDisabled(iso, date);
          const selected = value === iso;
          return <button type="button" role="gridcell" key={iso} disabled={disabled} aria-pressed={selected} aria-label={`${weekday(date)}, ${formatDate(iso)}${disabled ? ', unavailable' : ''}`} className={`doctor-date-picker-day${selected ? ' selected' : ''}${disabled ? ' unavailable' : ''}`} onClick={() => { onChange(iso); setOpen(false); }}>{day}</button>;
        })}
      </div>
      <p className="doctor-date-picker-hint">Only this clinician’s working days are selectable.</p>
    </div>}
  </div>;
}
