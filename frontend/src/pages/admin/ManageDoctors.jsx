import { useState, useEffect } from 'react';
import { UserPlus, X, Pencil, Save, Trash2, Stethoscope, Search, MapPin, ChevronDown, Building2 } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import FeedbackDialog from '../../components/FeedbackDialog';
import { getStaffTitle, STAFF_TITLES } from '../../utils/staffTitle';
import AdminModuleHeader from '../../components/AdminModuleHeader';

const ONE_HOUR_SLOTS = Array.from({ length: 13 }, (_, index) => {
  const start = new Date(2000, 0, 1, 7 + index);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const format = (date) => date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${format(start)} - ${format(end)}`;
});

export default function ManageDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [clinicDraft, setClinicDraft] = useState({ name: '', location: '', address: '', phone: '', whatsapp: '', email: '', hours: '' });
  const [editingClinicId, setEditingClinicId] = useState(null);
  const [clinicEditDraft, setClinicEditDraft] = useState({});
  const [formData, setFormData] = useState({
    name: '',
    title: 'Dr.',
    email: '',
    password: '',
    specialization: '',
    qualification: 'MBBS',
    roomNumber: 'Room 101',
    clinicId: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [clinicFormOpen, setClinicFormOpen] = useState(false);
  const [doctorQuery, setDoctorQuery] = useState('');
  const [doctorStatus, setDoctorStatus] = useState('All');
  const [customSpecialization, setCustomSpecialization] = useState('');
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [newClosedDate, setNewClosedDate] = useState('');

  const fetchDoctors = async () => {
    try {
      const { data } = await axiosInstance.get('/admin/doctors', { params: { refreshedAt: Date.now() } });
      setDoctors(data.doctors);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchClinics = async () => { try { const { data } = await axiosInstance.get('/admin/clinics'); setClinics(data.clinics || []); } catch (err) { console.error(err); } };

  useEffect(() => {
    fetchDoctors();
    fetchClinics();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCreateDoctor = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const submittedData = { ...formData, specialization: formData.specialization === 'Other' ? customSpecialization.trim() : formData.specialization };
      await axiosInstance.post('/admin/doctors', submittedData);
      const createdName = formData.name;
      setFormData({
        name: '',
        title: 'Dr.',
        email: '',
        password: '',
        specialization: '',
        qualification: 'MBBS',
        roomNumber: 'Room 101',
      });
      setCustomSpecialization('');
      await fetchDoctors();
      setFormOpen(false);
      setDialog({ open: true, type: 'success', title: 'Clinic staff account created', message: `${formData.title} ${createdName} was added to the clinic successfully.` });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add doctor');
      setDialog({ open: true, type: 'error', title: 'Could not create account', message: err.response?.data?.message || 'Failed to add doctor.' });
    } finally {
      setSubmitting(false);
    }
  };

  const createClinic = async (e) => { e.preventDefault(); try { const { data } = await axiosInstance.post('/admin/clinics', clinicDraft); setClinics((items) => [...items, data.clinic].sort((a,b) => a.name.localeCompare(b.name))); setClinicDraft({ name: '', location: '', address: '', phone: '', whatsapp: '', email: '', hours: '' }); setDialog({ open: true, type: 'success', title: 'Clinic added', message: 'The clinic and its contact details are ready.' }); } catch (err) { setDialog({ open: true, type: 'error', title: 'Could not add clinic', message: err.response?.data?.message || 'Try again.' }); } };
  const saveClinicDetails = async (e) => { e.preventDefault(); try { const { data } = await axiosInstance.put(`/admin/clinics/${editingClinicId}`, clinicEditDraft); setClinics((items) => items.map((clinic) => clinic._id === editingClinicId ? data.clinic : clinic)); setEditingClinicId(null); setDialog({ open: true, type: 'success', title: 'Clinic details updated', message: 'The public contact page now uses these clinic details.' }); } catch (err) { setDialog({ open: true, type: 'error', title: 'Clinic update failed', message: err.response?.data?.message || 'Could not save clinic details.' }); } };

  const handleToggleStatus = async (id) => {
    try {
      await axiosInstance.patch(`/admin/doctors/${id}/toggle`);
      fetchDoctors();
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Update failed', message: 'Failed to update doctor status.' });
    }
  };

  const startEdit = (doc) => {
    setEditingId(doc._id);
    setEditData({ name: doc.user?.name || doc.name || '', title: getStaffTitle(doc), email: doc.user?.email || doc.email || '', specialization: doc.specialization || '', qualification: doc.qualification || '', roomNumber: doc.roomNumber || '', clinicId: doc.clinic?._id || '', availableDays: doc.availableDays || [], timeSlots: doc.timeSlots || [], unavailableDates: doc.unavailableDates || [] });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await axiosInstance.put(`/admin/doctors/${editingId}`, {
        name: editData.name.trim(),
        title: editData.title,
        email: editData.email.trim().toLowerCase(),
        specialization: editData.specialization.trim(),
        qualification: editData.qualification.trim(),
        roomNumber: editData.roomNumber.trim(),
        availableDays: editData.availableDays,
        timeSlots: editData.timeSlots,
        unavailableDates: editData.unavailableDates,
        clinicId: editData.clinicId,
      });
      setDoctors((current) => current.map((doctor) => doctor._id === editingId ? data.doctor : doctor));
      setEditingId(null);
      setDialog({ open: true, type: 'success', title: 'Doctor details updated', message: 'The doctor profile was saved successfully.' });
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Update failed', message: err.response?.data?.message || 'Could not update doctor details.' });
    }
  };

  const confirmDelete = async () => {
    if (deleteConfirmation !== 'DELETE' || !deleteTarget) return;
    try {
      await axiosInstance.delete(`/admin/doctors/${deleteTarget._id}`);
      setDeleteTarget(null); setDeleteConfirmation(''); await fetchDoctors();
      setDialog({ open: true, type: 'success', title: 'Doctor deleted', message: 'The doctor account and profile were permanently deleted.' });
    } catch (err) {
      setDeleteTarget(null); setDeleteConfirmation('');
      setDialog({ open: true, type: 'error', title: 'Could not delete doctor', message: err.response?.data?.message || 'The doctor account could not be deleted.' });
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '0.6rem',
    borderRadius: '8px',
    border: '1px solid var(--border)',
  };

  const visibleDoctors = doctors.filter((doctor) => {
    const query = doctorQuery.trim().toLowerCase();
    const matchesQuery = !query || [doctor.user?.name, doctor.name, doctor.user?.email, doctor.email, doctor.specialization, doctor.clinic?.name]
      .some((value) => value?.toLowerCase().includes(query));
    return matchesQuery && (doctorStatus === 'All' || (doctorStatus === 'Active' ? doctor.isActive : !doctor.isActive));
  });

  return (
    <div>
      <AdminModuleHeader Icon={Stethoscope} eyebrow="CLINIC DIRECTORY" title="Manage clinic staff" description="Manage staff profiles, locations, and appointment availability from one place." metrics={[
        { label: 'Staff members', value: doctors.length, Icon: Stethoscope },
        { label: 'Active clinicians', value: doctors.filter((doctor) => doctor.isActive).length, Icon: UserPlus },
        { label: 'Clinic locations', value: clinics.length, Icon: Building2 },
      ]} actions={
          <button type="button" className="btn btn-primary" onClick={() => { setFormOpen((open) => !open); setClinicFormOpen(false); setError(''); }} aria-expanded={formOpen} aria-controls="create-doctor-form"><UserPlus size={17}/>{formOpen ? 'Close staff form' : 'Add clinic staff'}</button>
      }/>

      <section className="card clinic-admin-section">
        <div className="clinic-admin-heading"><div><span className="doctor-admin-eyebrow">LOCATIONS</span><h2>Clinic locations</h2><p>{clinics.length} location{clinics.length === 1 ? '' : 's'} · Contact details shown on the public Contact page</p></div><button type="button" className="btn btn-outline" onClick={() => setClinicFormOpen((open) => !open)} aria-expanded={clinicFormOpen} aria-controls="clinic-create-form"><ChevronDown size={17} className={clinicFormOpen ? 'rotate-icon' : ''}/>{clinicFormOpen ? 'Hide form' : 'Add location'}</button></div>
        {clinicFormOpen && <form id="clinic-create-form" onSubmit={createClinic} className="clinic-admin-form"><input aria-label="Clinic name" required placeholder="Clinic name" value={clinicDraft.name} onChange={(e) => setClinicDraft({ ...clinicDraft, name: e.target.value })} style={inputStyle}/><input aria-label="Building or campus" placeholder="Building / campus" value={clinicDraft.location} onChange={(e) => setClinicDraft({ ...clinicDraft, location: e.target.value })} style={inputStyle}/><input aria-label="Street address" placeholder="Street address" value={clinicDraft.address} onChange={(e) => setClinicDraft({ ...clinicDraft, address: e.target.value })} style={inputStyle}/><input aria-label="Clinic phone" type="tel" placeholder="Phone number" value={clinicDraft.phone} onChange={(e) => setClinicDraft({ ...clinicDraft, phone: e.target.value })} style={inputStyle}/><input aria-label="Clinic WhatsApp" type="tel" placeholder="WhatsApp number (with country code)" value={clinicDraft.whatsapp} onChange={(e) => setClinicDraft({ ...clinicDraft, whatsapp: e.target.value })} style={inputStyle}/><input aria-label="Clinic email" type="email" placeholder="Contact email" value={clinicDraft.email} onChange={(e) => setClinicDraft({ ...clinicDraft, email: e.target.value })} style={inputStyle}/><input aria-label="Clinic opening hours" placeholder="Opening hours" value={clinicDraft.hours} onChange={(e) => setClinicDraft({ ...clinicDraft, hours: e.target.value })} style={inputStyle}/><button className="btn btn-primary">Save clinic</button></form>}
        {clinics.length > 0 ? <div className="clinic-admin-grid">{clinics.map((clinic) => <article key={clinic._id} className="clinic-admin-card"><div className="clinic-admin-card-title"><div className="feature-icon-box"><MapPin size={19}/></div><div><h3>{clinic.name}</h3><p>{[clinic.location, clinic.hours].filter(Boolean).join(' · ') || 'Clinic location'}</p></div><button type="button" className="btn btn-outline" onClick={() => { setEditingClinicId(clinic._id); setClinicEditDraft({ name: clinic.name || '', location: clinic.location || '', address: clinic.address || '', phone: clinic.phone || '', whatsapp: clinic.whatsapp || '', email: clinic.email || '', hours: clinic.hours || '' }); }}>Edit</button></div><p className="clinic-admin-contact">{[clinic.address, clinic.phone, clinic.whatsapp, clinic.email].filter(Boolean).join(' · ') || 'Contact details not set'}</p>{editingClinicId === clinic._id && <form onSubmit={saveClinicDetails} className="clinic-admin-form clinic-admin-edit"><input aria-label="Edit clinic name" required value={clinicEditDraft.name} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, name: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic location" placeholder="Building / campus" value={clinicEditDraft.location} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, location: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic address" placeholder="Street address" value={clinicEditDraft.address} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, address: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic phone" type="tel" placeholder="Phone number" value={clinicEditDraft.phone} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, phone: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic WhatsApp" type="tel" placeholder="WhatsApp number" value={clinicEditDraft.whatsapp} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, whatsapp: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic email" type="email" placeholder="Contact email" value={clinicEditDraft.email} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, email: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic hours" placeholder="Opening hours" value={clinicEditDraft.hours} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, hours: e.target.value })} style={inputStyle}/><div className="clinic-admin-edit-actions"><button className="btn btn-primary">Save details</button><button type="button" className="btn btn-outline" onClick={() => setEditingClinicId(null)}>Cancel</button></div></form>}</article>)}</div> : <div className="clinic-admin-empty"><Building2 size={20}/><span>No clinic locations added yet.</span></div>}
      </section>

      {formOpen && <div className="card doctor-create-panel" style={{ marginBottom: '1.25rem', position: 'relative' }}>

        <button type="button" onClick={() => { setFormOpen(false); setError(''); }} aria-label="Close doctor form" title="Close form" style={{ position: 'absolute', top: '1rem', right: '1rem', border: 0, borderRadius: 6, padding: 5, background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20}/></button><h3 style={{ margin: '1rem 2rem 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <UserPlus size={20} color="#0d9488" /> Add New Clinic Staff Member
        </h3>
        {formOpen && error && (
          <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '0.7rem', borderRadius: '8px', marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form id="create-doctor-form" onSubmit={handleCreateDoctor} className="doctor-create-form">
          <select name="title" required value={formData.title} onChange={handleChange} aria-label="Staff title" style={inputStyle}>{STAFF_TITLES.map((title) => <option key={title} value={title}>{title}</option>)}</select>
          <input name="name" type="text" required placeholder="Full Name" value={formData.name} onChange={handleChange} style={inputStyle} />
          <input name="email" type="email" required placeholder="Email (Login ID)" value={formData.email} onChange={handleChange} style={inputStyle} />
          <input name="password" type="password" required minLength={8} placeholder="Temporary Password (8+ characters)" value={formData.password} onChange={handleChange} style={inputStyle} />
          <div>
            <select name="specialization" required value={formData.specialization} onChange={handleChange} style={inputStyle} aria-label="Doctor specialization">
              <option value="" disabled>Select specialization</option>
              {['General Physician', 'Cardiologist', 'Dermatologist', 'Pediatrician', 'Orthopedist', 'Gynecologist', 'Ophthalmologist', 'ENT Specialist', 'Dentist', 'Psychiatrist', 'Physiotherapist', 'Other'].map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </div>
          {formData.specialization === 'Other' && <input name="customSpecialization" type="text" required placeholder="Specify specialization" value={customSpecialization} onChange={(e) => setCustomSpecialization(e.target.value)} style={inputStyle} />}
          <input name="qualification" type="text" placeholder="Qualification (e.g., MBBS, MD)" value={formData.qualification} onChange={handleChange} style={inputStyle} />
          <input name="roomNumber" type="text" placeholder="Clinic Room (e.g., Room 102)" value={formData.roomNumber} onChange={handleChange} style={inputStyle} />
          {clinics.length > 0 && <select name="clinicId" value={formData.clinicId} onChange={handleChange} aria-label="Assign clinic" style={inputStyle}><option value="">Main clinic (unassigned)</option>{clinics.map((clinic) => <option key={clinic._id} value={clinic._id}>{clinic.name}{clinic.location ? ` — ${clinic.location}` : ''}</option>)}</select>}

          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? 'Creating Account...' : 'Create Staff Account'}
            </button>
          </div>
        </form></div>}
      <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))} />
      {deleteTarget && <div className="feedback-backdrop"><section className="feedback-dialog error" role="alertdialog" aria-modal="true" aria-labelledby="delete-doctor-title"><button className="feedback-close" type="button" onClick={() => setDeleteTarget(null)} aria-label="Close delete confirmation"><X size={20}/></button><Trash2 className="feedback-icon" size={64}/><h2 id="delete-doctor-title">Permanently delete clinic staff member?</h2><p>This removes {getStaffTitle(deleteTarget)} {deleteTarget.user?.name || deleteTarget.name || 'this staff member'} and their account. Type <strong>DELETE</strong> to confirm.</p><input autoFocus aria-label="Type DELETE to confirm" value={deleteConfirmation} onChange={(e) => setDeleteConfirmation(e.target.value)} placeholder="Type DELETE" style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 14 }}/><div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}><button type="button" className="btn btn-outline" onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="btn" disabled={deleteConfirmation !== 'DELETE'} onClick={confirmDelete} style={{ background: 'var(--danger)', color: '#fff' }}>Delete permanently</button></div></section></div>}

      <section className="doctor-records-section">
        <div className="doctor-directory-heading"><div><span className="doctor-admin-eyebrow">STAFF DIRECTORY</span><h2>Registered clinic staff <span>{doctors.length}</span></h2><p>Search profiles and manage staff access or availability.</p></div><div className="doctor-directory-filters"><label className="doctor-search"><Search size={17}/><input value={doctorQuery} onChange={(e) => setDoctorQuery(e.target.value)} type="search" placeholder="Search name, specialty, clinic" aria-label="Search clinic staff"/></label><select value={doctorStatus} onChange={(e) => setDoctorStatus(e.target.value)} aria-label="Filter by account status"><option>All</option><option>Active</option><option>Inactive</option></select></div></div>
        {visibleDoctors.length === 0 ? (
          <div className="clinic-admin-empty"><Stethoscope size={20}/><span>{doctors.length ? 'No staff match your search or filter.' : 'No clinic staff added yet.'}</span></div>
        ) : (
          <div className="doctor-record-grid">
            {visibleDoctors.map((doc) => (
              <article className="doctor-record-card" key={doc._id}>
                <div className="doctor-record-header"><div className="feature-icon-box"><Stethoscope size={22}/></div><div className="doctor-record-title"><h4>{getStaffTitle(doc)} {doc.user?.name?.trim() || doc.name?.trim() || 'Name unavailable'}</h4><p>{doc.specialization} {doc.qualification && `· ${doc.qualification}`}</p></div><span className={`badge ${doc.isActive ? 'badge-approved' : 'badge-cancelled'}`}>{doc.isActive ? 'Active' : 'Inactive'}</span></div>
                <div className="doctor-record-details"><div><span>Clinic room</span><strong>{doc.roomNumber || 'Not set'}</strong></div><div><span>Clinic</span><strong>{doc.clinic?.name || 'Main clinic'}</strong></div><div><span>Email</span><strong>{doc.user?.email || doc.email || '—'}</strong></div></div>
                <div className="doctor-record-availability"><h5>Available days</h5><div className="doctor-record-chips">{(doc.availableDays || []).length ? doc.availableDays.map((day) => <span key={day}>{day}</span>) : <small>No days configured</small>}</div><h5>Appointment slots</h5><div className="doctor-record-chips times">{(doc.timeSlots || []).length ? doc.timeSlots.map((slot) => <span key={slot}>{slot}</span>) : <small>No slots configured</small>}</div></div>
                <div className="doctor-record-actions"><button type="button" onClick={() => handleToggleStatus(doc._id)} className={`btn doctor-action-button ${doc.isActive ? 'deactivate' : 'activate'}`}>{doc.isActive ? 'Deactivate' : 'Activate'}</button><button type="button" onClick={() => editingId === doc._id ? setEditingId(null) : startEdit(doc)} className="btn doctor-action-button edit"><Pencil size={14}/> Edit details</button><button type="button" onClick={() => { setDeleteTarget(doc); setDeleteConfirmation(''); }} className="btn doctor-action-button delete"><Trash2 size={14}/> Delete</button></div>
                {editingId === doc._id && <form onSubmit={saveEdit} className="doctor-edit-form">
                  <select aria-label="Staff title" required value={editData.title} onChange={(e) => setEditData({ ...editData, title: e.target.value })} style={inputStyle}>{STAFF_TITLES.map((title) => <option key={title} value={title}>{title}</option>)}</select>
                  <input aria-label="Staff name" required value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} placeholder="Staff name" style={inputStyle}/>
                  <input aria-label="Doctor email" type="email" required value={editData.email} onChange={(e) => setEditData({ ...editData, email: e.target.value })} placeholder="Email" style={inputStyle}/>
                  <input aria-label="Specialization" required value={editData.specialization} onChange={(e) => setEditData({ ...editData, specialization: e.target.value })} placeholder="Specialization" style={inputStyle}/>
                  <input aria-label="Qualification" value={editData.qualification} onChange={(e) => setEditData({ ...editData, qualification: e.target.value })} placeholder="Qualification" style={inputStyle}/>
                  <input aria-label="Room number" value={editData.roomNumber} onChange={(e) => setEditData({ ...editData, roomNumber: e.target.value })} placeholder="Room number" style={inputStyle}/>
                  {clinics.length > 0 && <select aria-label="Clinic location" value={editData.clinicId || ''} onChange={(e) => setEditData({ ...editData, clinicId: e.target.value })} style={inputStyle}><option value="">Main clinic (unassigned)</option>{clinics.map((clinic) => <option key={clinic._id} value={clinic._id}>{clinic.name}</option>)}</select>}
                  <div style={{ gridColumn: '1 / -1' }}><strong>Available days</strong><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((day) => <label key={day} style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><input type="checkbox" checked={editData.availableDays?.includes(day)} onChange={() => setEditData({ ...editData, availableDays: editData.availableDays.includes(day) ? editData.availableDays.filter((item) => item !== day) : [...editData.availableDays, day] })}/>{day}</label>)}</div></div>
                  <div style={{ gridColumn: '1 / -1' }}><strong>Leave and clinic holidays</strong><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}>{(editData.unavailableDates || []).map((date) => <span key={date} className="doctor-record-chip">{date}<button type="button" aria-label={`Remove unavailable date ${date}`} onClick={() => setEditData({ ...editData, unavailableDates: editData.unavailableDates.filter((item) => item !== date) })}>×</button></span>)}</div><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input type="date" aria-label="Add unavailable date" value={newClosedDate} onChange={(e) => setNewClosedDate(e.target.value)} style={{ ...inputStyle, maxWidth: 220 }}/><button type="button" className="btn btn-outline" onClick={() => { if (newClosedDate && !editData.unavailableDates.includes(newClosedDate)) setEditData({ ...editData, unavailableDates: [...editData.unavailableDates, newClosedDate].sort() }); setNewClosedDate(''); }}>Block date</button></div></div>
                  <div style={{ gridColumn: '1 / -1' }}><strong>Choose appointment slots</strong><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}>{(editData.timeSlots || []).map((slot) => <span key={slot} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 999, background: 'var(--bg-main)' }}>{slot}<button type="button" aria-label={`Remove ${slot}`} onClick={() => setEditData({ ...editData, timeSlots: editData.timeSlots.filter((item) => item !== slot) })} style={{ border: 0, background: 'transparent', color: 'var(--danger)', cursor: 'pointer' }}>×</button></span>)}</div><select aria-label="Choose appointment slots" value="" onChange={(e) => { const slot = e.target.value; if (slot && !editData.timeSlots.includes(slot)) setEditData({ ...editData, timeSlots: [...editData.timeSlots, slot].sort((a,b)=>a.localeCompare(b)) }); }} style={{ ...inputStyle, maxWidth: 360 }}><option value="" disabled>Choose appointment slots</option>{ONE_HOUR_SLOTS.map((slot) => <option key={slot} value={slot} disabled={editData.timeSlots?.includes(slot)}>{slot}</option>)}</select></div>
                  <button type="submit" className="btn btn-primary"><Save size={16}/> Save changes</button>
                </form>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
