import { useEffect, useState } from 'react';
import { Download, Package, CalendarOff, Clock3, ShieldCheck } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import FeedbackDialog from '../../components/FeedbackDialog';
import FormDisclosure from '../../components/FormDisclosure';
import AdminModuleHeader from '../../components/AdminModuleHeader';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };

export default function ClinicOperations() {
  const [resources, setResources] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [closures, setClosures] = useState([]);
  const [retention, setRetention] = useState({ appointmentRetentionDays: 0, overdueRecords: 0, automaticDeletion: false });
  const [draft, setDraft] = useState({ name: '', kind: 'Equipment', quantity: 1, lowStockThreshold: 0, unit: 'unit', clinicId: '' });
  const [closureDraft, setClosureDraft] = useState({ date: '', reason: '', clinicId: '' });
  const [hoursDrafts, setHoursDrafts] = useState({});
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });

  const load = async () => {
    try {
      const [resourceResult, closureResult, clinicResult, retentionResult] = await Promise.all([
        axiosInstance.get('/admin/resources'), axiosInstance.get('/admin/closures'), axiosInstance.get('/admin/clinics'), axiosInstance.get('/admin/retention'),
      ]);
      setResources(resourceResult.data.resources || []);
      setClosures(closureResult.data.closures || []);
      setClinics(clinicResult.data.clinics || []);
      setRetention(retentionResult.data);
    } catch (error) { setDialog({ open: true, type: 'error', title: 'Could not load clinic operations', message: error.response?.data?.message || 'Try refreshing this page.' }); }
  };
  useEffect(() => { load(); }, []);

  const createResource = async (event) => {
    event.preventDefault(); setSaving(true);
    try { await axiosInstance.post('/admin/resources', draft); setDraft({ name: '', kind: 'Equipment', quantity: 1, lowStockThreshold: 0, unit: 'unit', clinicId: '' }); await load(); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Resource not added', message: error.response?.data?.message || 'Could not add this resource.' }); }
    finally { setSaving(false); }
  };

  const saveResource = async (resource) => {
    try { await axiosInstance.patch(`/admin/resources/${resource._id}`, { quantity: Number(resource.quantity), lowStockThreshold: Number(resource.lowStockThreshold), unit: resource.unit }); await load(); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Inventory not updated', message: error.response?.data?.message || 'Could not save inventory.' }); }
  };

  const createClosure = async (event) => {
    event.preventDefault();
    try { const { data } = await axiosInstance.post('/admin/closures', closureDraft); setClosureDraft({ date: '', reason: '', clinicId: '' }); await load(); setDialog({ open: true, type: 'success', title: 'Closure scheduled', message: `${data.cancelledAppointments} existing appointment${data.cancelledAppointments === 1 ? '' : 's'} were cancelled and students notified.` }); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Closure not scheduled', message: error.response?.data?.message || 'Could not schedule this closure.' }); }
  };

  const removeClosure = async (closure) => {
    try { await axiosInstance.delete(`/admin/closures/${closure._id}`); setClosures((items) => items.filter((item) => item._id !== closure._id)); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Closure not removed', message: error.response?.data?.message || 'Try again.' }); }
  };

  const hoursFor = (clinic) => hoursDrafts[clinic._id] || clinic.businessHours || Object.fromEntries(DAYS.map((day) => [day, { closed: true, open: '09:00', close: '17:00' }]));
  const saveHours = async (clinic) => {
    try { const { data } = await axiosInstance.put(`/admin/clinics/${clinic._id}`, { businessHours: hoursFor(clinic) }); setClinics((items) => items.map((item) => item._id === clinic._id ? data.clinic : item)); setHoursDrafts((items) => ({ ...items, [clinic._id]: data.clinic.businessHours })); setDialog({ open: true, type: 'success', title: 'Opening hours updated', message: `${clinic.name} opening hours were updated.` }); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Hours not saved', message: error.response?.data?.message || 'Check the times and try again.' }); }
  };

  const saveRetention = async (event) => {
    event.preventDefault();
    try { const { data } = await axiosInstance.put('/admin/retention', { appointmentRetentionDays: Number(retention.appointmentRetentionDays) }); setRetention((current) => ({ ...current, ...data })); setDialog({ open: true, type: 'success', title: 'Retention policy saved', message: 'Retention dates were updated. Records are not automatically deleted.' }); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Policy not saved', message: error.response?.data?.message || 'Try again.' }); }
  };

  const exportData = async () => {
    try { const { data } = await axiosInstance.get('/admin/appointments/export', { responseType: 'blob' }); const url = URL.createObjectURL(data); const link = document.createElement('a'); link.href = url; link.download = 'clinic-appointments-export.csv'; link.click(); URL.revokeObjectURL(url); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Export failed', message: error.response?.data?.message || 'Could not export appointment data.' }); }
  };

  return <div>
    <AdminModuleHeader Icon={Package} eyebrow="FACILITIES & RESOURCES" title="Clinic operations" description="Manage supplies, rooms, equipment, clinic schedules, and appointment data." metrics={[
      { label: 'Tracked resources', value: resources.length, Icon: Package },
      { label: 'Scheduled closures', value: closures.length, Icon: CalendarOff },
      { label: 'Past review date', value: retention.overdueRecords || 0, Icon: ShieldCheck },
    ]}/>
    <section className="card clinic-ops-section"><div className="clinic-ops-title"><div><Package size={19}/><div><h2>Rooms, equipment &amp; supplies</h2><p>Track stock and let students request bookable rooms or equipment.</p></div></div></div>
      <FormDisclosure label="Add clinic resource"><form className="clinic-ops-form" onSubmit={createResource}><input required maxLength={100} aria-label="Resource name" placeholder="Resource name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })}/><select aria-label="Resource type" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}><option>Equipment</option><option>Room</option><option>Supply</option></select><input type="number" min="0" step="1" aria-label="Quantity" value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}/><input type="number" min="0" step="1" aria-label="Low stock threshold" value={draft.lowStockThreshold} onChange={(e) => setDraft({ ...draft, lowStockThreshold: e.target.value })}/><input aria-label="Unit" value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} placeholder="unit / box"/>{clinics.length > 0 && <select aria-label="Resource clinic" value={draft.clinicId} onChange={(e) => setDraft({ ...draft, clinicId: e.target.value })}><option value="">Shared resource</option>{clinics.map((clinic) => <option key={clinic._id} value={clinic._id}>{clinic.name}</option>)}</select>}<button className="btn btn-primary" disabled={saving}>Add resource</button></form></FormDisclosure>
      {resources.length ? <div className="clinic-ops-list">{resources.map((resource) => <article key={resource._id} className={resource.kind === 'Supply' && resource.quantity <= resource.lowStockThreshold ? 'low-stock' : ''}><div><strong>{resource.name}</strong><span>{resource.kind} · {resource.clinic?.name || 'Shared'}</span></div><FormDisclosure label="Adjust resource"><label>Quantity<input type="number" min="0" step="1" value={resource.quantity} onChange={(e) => setResources((items) => items.map((item) => item._id === resource._id ? { ...item, quantity: e.target.value } : item))}/></label><label>Alert at<input type="number" min="0" step="1" value={resource.lowStockThreshold} onChange={(e) => setResources((items) => items.map((item) => item._id === resource._id ? { ...item, lowStockThreshold: e.target.value } : item))}/></label><label>Unit<input value={resource.unit} onChange={(e) => setResources((items) => items.map((item) => item._id === resource._id ? { ...item, unit: e.target.value } : item))}/></label>{resource.kind === 'Supply' && resource.quantity <= resource.lowStockThreshold && <span className="low-stock-label">Low stock</span>}<button type="button" className="btn btn-outline" onClick={() => saveResource(resource)}>Save stock</button><button type="button" className="btn btn-outline" onClick={async () => { if (window.confirm(`Archive ${resource.name}?`)) { await axiosInstance.delete(`/admin/resources/${resource._id}`); setResources((items) => items.filter((item) => item._id !== resource._id)); } }}>Archive</button></FormDisclosure></article>)}</div> : <p className="dashboard-muted">No clinic resources have been added.</p>}
    </section>

    <section className="card clinic-ops-section"><div className="clinic-ops-title"><div><CalendarOff size={19}/><div><h2>Clinic closures</h2><p>Booking is blocked on closure dates; existing visits are cancelled with in-app notices.</p></div></div></div><FormDisclosure label="Schedule clinic closure"><form className="clinic-ops-form" onSubmit={createClosure}><input type="date" min={today()} required aria-label="Closure date" value={closureDraft.date} onChange={(e) => setClosureDraft({ ...closureDraft, date: e.target.value })}/><input required maxLength={240} placeholder="Closure reason" aria-label="Closure reason" value={closureDraft.reason} onChange={(e) => setClosureDraft({ ...closureDraft, reason: e.target.value })}/>{clinics.length > 0 && <select aria-label="Clinic" value={closureDraft.clinicId} onChange={(e) => setClosureDraft({ ...closureDraft, clinicId: e.target.value })}><option value="">All clinics</option>{clinics.map((clinic) => <option key={clinic._id} value={clinic._id}>{clinic.name}</option>)}</select>}<button className="btn btn-primary">Schedule closure</button></form></FormDisclosure>{closures.length ? <div className="clinic-ops-list">{closures.map((closure) => <article key={closure._id}><div><strong>{closure.date} · {closure.clinic?.name || 'All clinics'}</strong><span>{closure.reason}</span></div><button className="btn btn-outline" type="button" onClick={() => removeClosure(closure)}>Remove</button></article>)}</div> : <p className="dashboard-muted">No upcoming closures.</p>}</section>

    {clinics.map((clinic) => <section className="card clinic-ops-section" key={clinic._id}><div className="clinic-ops-title"><div><Clock3 size={19}/><div><h2>{clinic.name} opening hours</h2><p>Clinician weekday schedules determine bookable days and times. Date-specific clinic closures block bookings.</p></div></div></div><FormDisclosure label={`Edit ${clinic.name} hours`}><div className="clinic-hours-grid">{DAYS.map((day) => { const hours = hoursFor(clinic); const schedule = hours[day] || { closed: true, open: '09:00', close: '17:00' }; return <div key={day}><strong>{day[0].toUpperCase() + day.slice(1)}</strong><label><input type="checkbox" checked={Boolean(schedule.closed)} onChange={(e) => setHoursDrafts((items) => ({ ...items, [clinic._id]: { ...hours, [day]: { ...schedule, closed: e.target.checked } } }))}/> Closed</label><input type="time" disabled={schedule.closed} value={schedule.open || ''} onChange={(e) => setHoursDrafts((items) => ({ ...items, [clinic._id]: { ...hours, [day]: { ...schedule, open: e.target.value } } }))}/><input type="time" disabled={schedule.closed} value={schedule.close || ''} onChange={(e) => setHoursDrafts((items) => ({ ...items, [clinic._id]: { ...hours, [day]: { ...schedule, close: e.target.value } } }))}/></div>; })}</div><button type="button" className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => saveHours(clinic)}>Save opening hours</button></FormDisclosure></section>)}

    <section className="card clinic-ops-section"><div className="clinic-ops-title"><div><ShieldCheck size={19}/><div><h2>Data export &amp; retention</h2><p>Set review dates and export a clinic appointment register. Expired records are flagged, not automatically deleted.</p></div></div></div><FormDisclosure label="Edit retention policy"><form className="clinic-retention-form" onSubmit={saveRetention}><label>Keep appointment records for<select value={retention.appointmentRetentionDays} onChange={(e) => setRetention((current) => ({ ...current, appointmentRetentionDays: Number(e.target.value) }))}><option value={0}>No expiry</option><option value={365}>1 year</option><option value={730}>2 years</option><option value={1825}>5 years</option></select></label><span>{retention.overdueRecords || 0} record{retention.overdueRecords === 1 ? '' : 's'} past review date</span><button type="submit" className="btn btn-primary">Save policy</button><button type="button" className="btn btn-outline" onClick={exportData}><Download size={16}/>Export appointment CSV</button></form></FormDisclosure></section>
    <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))}/>
  </div>;
}
