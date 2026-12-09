import { useState, useEffect } from 'react';
import { UserPlus, X, Pencil, Save, Trash2, Stethoscope, Search, MapPin, Building2 } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import FeedbackDialog from '../../components/FeedbackDialog';
import { getStaffTitle, STAFF_TITLES } from '../../utils/staffTitle';
import AdminModuleHeader from '../../components/AdminModuleHeader';
import ModalPortal from '../../components/ModalPortal';

const ONE_HOUR_SLOTS = Array.from({ length: 13 }, (_, index) => {
  const start = new Date(2000, 0, 1, 7 + index);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const format = (date) => date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${format(start)} - ${format(end)}`;
});

export default function ManageDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [editingClinicId, setEditingClinicId] = useState(null);
  const [clinicEditDraft, setClinicEditDraft] = useState({});
  const [doctorQuery, setDoctorQuery] = useState('');
  const [doctorStatus, setDoctorStatus] = useState('All');
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [newClosedDate, setNewClosedDate] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newDoctor, setNewDoctor] = useState({
    title: 'Dr.',
    name: '',
    email: '',
    password: '',
    specialization: '',
    qualification: 'MBBS',
    licenseNumber: '',
    experienceYears: 0,
    bio: '',
    languages: '',
    consultationType: 'In-person',
    appointmentDurationMinutes: 60,
    maxAppointmentsPerSlot: 1,
    roomNumber: 'Room 101',
    phone: '',
    isPubliclyVisible: true,
    credentialsVerifiedAt: '',
    joinedAt: '',
  });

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

  useEffect(() => {
    if (!editingId) return undefined;
    const handleKeyDown = (event) => { if (event.key === 'Escape') setEditingId(null); };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingId]);

  const createDoctor = async (event) => {
    event.preventDefault();
    setCreating(true);
    try {
      const payload = {
        ...newDoctor,
        name: newDoctor.name.trim(),
        email: newDoctor.email.trim().toLowerCase(),
        specialization: newDoctor.specialization.trim(),
        qualification: newDoctor.qualification.trim(),
        licenseNumber: newDoctor.licenseNumber.trim(),
        bio: newDoctor.bio.trim(),
        languages: newDoctor.languages.split(',').map((item) => item.trim()).filter(Boolean),
        experienceYears: Number(newDoctor.experienceYears),
        appointmentDurationMinutes: Number(newDoctor.appointmentDurationMinutes),
        maxAppointmentsPerSlot: Number(newDoctor.maxAppointmentsPerSlot),
        credentialsVerifiedAt: newDoctor.credentialsVerifiedAt || null,
        joinedAt: newDoctor.joinedAt || null,
      };
      await axiosInstance.post('/admin/doctors', payload);
      setCreateOpen(false);
      setNewDoctor({
        title: 'Dr.', name: '', email: '', password: '', specialization: '', qualification: 'MBBS',
        licenseNumber: '', experienceYears: 0, bio: '', languages: '', consultationType: 'In-person',
        appointmentDurationMinutes: 60, maxAppointmentsPerSlot: 1, roomNumber: 'Room 101',
        phone: '', isPubliclyVisible: true, credentialsVerifiedAt: '', joinedAt: '',
      });
      await fetchDoctors();
      setDialog({ open: true, type: 'success', title: 'Doctor account created', message: 'The clinician was added to Atria Institute of Technology Campus Clinic.' });
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Could not create doctor', message: err.response?.data?.message || 'The doctor account could not be created.' });
    } finally {
      setCreating(false);
    }
  };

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
    setEditData({
      name: doc.user?.name || doc.name || '',
      title: getStaffTitle(doc),
      email: doc.user?.email || doc.email || '',
      specialization: doc.specialization || '',
      qualification: doc.qualification || '',
      licenseNumber: doc.licenseNumber || '',
      experienceYears: doc.experienceYears ?? 0,
      bio: doc.bio || '',
      languages: (doc.languages || []).join(', '),
      consultationType: doc.consultationType || 'In-person',
      appointmentDurationMinutes: doc.appointmentDurationMinutes ?? 60,
      maxAppointmentsPerSlot: doc.maxAppointmentsPerSlot ?? 1,
      roomNumber: doc.roomNumber || '',
      phone: doc.phone || '',
      isPubliclyVisible: doc.isPubliclyVisible !== false,
      credentialsVerifiedAt: doc.credentialsVerifiedAt ? new Date(doc.credentialsVerifiedAt).toISOString().slice(0, 10) : '',
      joinedAt: doc.joinedAt ? new Date(doc.joinedAt).toISOString().slice(0, 10) : '',
      availableDays: doc.availableDays || [],
      timeSlots: doc.timeSlots || [],
      unavailableDates: doc.unavailableDates || [],
    });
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
        licenseNumber: editData.licenseNumber.trim(),
        experienceYears: Number(editData.experienceYears),
        bio: editData.bio.trim(),
        languages: editData.languages.split(',').map((item) => item.trim()).filter(Boolean),
        consultationType: editData.consultationType,
        appointmentDurationMinutes: Number(editData.appointmentDurationMinutes),
        maxAppointmentsPerSlot: Number(editData.maxAppointmentsPerSlot),
        roomNumber: editData.roomNumber.trim(),
        phone: editData.phone.trim(),
        isPubliclyVisible: editData.isPubliclyVisible,
        credentialsVerifiedAt: editData.credentialsVerifiedAt || null,
        joinedAt: editData.joinedAt || null,
        availableDays: editData.availableDays,
        timeSlots: editData.timeSlots,
        unavailableDates: editData.unavailableDates,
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
      ]}/>

      <section className="card clinic-admin-section">
        <div className="clinic-admin-heading"><div><span className="doctor-admin-eyebrow">LOCATIONS</span><h2>Clinic locations</h2><p>{clinics.length} location{clinics.length === 1 ? '' : 's'} · Contact details shown on the public Contact page</p></div></div>
        {clinics.length > 0 ? <div className="clinic-admin-grid">{clinics.map((clinic) => <article key={clinic._id} className="clinic-admin-card"><div className="clinic-admin-card-title"><div className="feature-icon-box"><MapPin size={19}/></div><div><h3>{clinic.name}</h3><p>{[clinic.location, clinic.hours].filter(Boolean).join(' · ') || 'Clinic location'}</p></div><button type="button" className="btn btn-outline" onClick={() => { setEditingClinicId(clinic._id); setClinicEditDraft({ name: clinic.name || '', location: clinic.location || '', address: clinic.address || '', phone: clinic.phone || '', whatsapp: clinic.whatsapp || '', email: clinic.email || '', hours: clinic.hours || '' }); }}>Edit</button></div><p className="clinic-admin-contact">{[clinic.address, clinic.phone, clinic.whatsapp, clinic.email].filter(Boolean).join(' · ') || 'Contact details not set'}</p>{editingClinicId === clinic._id && <form onSubmit={saveClinicDetails} className="clinic-admin-form clinic-admin-edit"><input aria-label="Edit clinic name" required value={clinicEditDraft.name} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, name: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic location" placeholder="Building / campus" value={clinicEditDraft.location} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, location: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic address" placeholder="Street address" value={clinicEditDraft.address} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, address: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic phone" type="tel" placeholder="Phone number" value={clinicEditDraft.phone} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, phone: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic WhatsApp" type="tel" placeholder="WhatsApp number" value={clinicEditDraft.whatsapp} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, whatsapp: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic email" type="email" placeholder="Contact email" value={clinicEditDraft.email} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, email: e.target.value })} style={inputStyle}/><input aria-label="Edit clinic hours" placeholder="Opening hours" value={clinicEditDraft.hours} onChange={(e) => setClinicEditDraft({ ...clinicEditDraft, hours: e.target.value })} style={inputStyle}/><div className="clinic-admin-edit-actions"><button className="btn btn-primary">Save details</button><button type="button" className="btn btn-outline" onClick={() => setEditingClinicId(null)}>Cancel</button></div></form>}</article>)}</div> : <div className="clinic-admin-empty"><Building2 size={20}/><span>No clinic locations added yet.</span></div>}
      </section>

      <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))} />
      {deleteTarget && <ModalPortal><div className="feedback-backdrop"><section className="feedback-dialog error" role="alertdialog" aria-modal="true" aria-labelledby="delete-doctor-title"><button className="feedback-close" type="button" onClick={() => setDeleteTarget(null)} aria-label="Close delete confirmation"><X size={20}/></button><Trash2 className="feedback-icon" size={64}/><h2 id="delete-doctor-title">Permanently delete clinic staff member?</h2><p>This removes {getStaffTitle(deleteTarget)} {deleteTarget.user?.name || deleteTarget.name || 'this staff member'} and their account. Type <strong>DELETE</strong> to confirm.</p><input autoFocus aria-label="Type DELETE to confirm" value={deleteConfirmation} onChange={(e) => setDeleteConfirmation(e.target.value)} placeholder="Type DELETE" style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 14 }}/><div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}><button type="button" className="btn btn-outline" onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="btn" disabled={deleteConfirmation !== 'DELETE'} onClick={confirmDelete} style={{ background: 'var(--danger)', color: '#fff' }}>Delete permanently</button></div></section></div></ModalPortal>}

      <section className="doctor-records-section">
        <div className="doctor-directory-heading">
          <div className="doctor-directory-copy"><span className="doctor-admin-eyebrow">STAFF DIRECTORY</span><h2>Clinic staff <span>{doctors.length} {doctors.length === 1 ? 'member' : 'members'}</span></h2><p>Search staff profiles and manage account access and availability.</p></div>
          <div className="doctor-directory-filters">
            <label className="doctor-search"><Search size={17}/><input value={doctorQuery} onChange={(e) => setDoctorQuery(e.target.value)} type="search" placeholder="Search name, specialty, clinic" aria-label="Search clinic staff"/></label>
            <select value={doctorStatus} onChange={(e) => setDoctorStatus(e.target.value)} aria-label="Filter by account status"><option>All</option><option>Active</option><option>Inactive</option></select>
            <button type="button" className="btn btn-primary" onClick={() => setCreateOpen((open) => !open)}><UserPlus size={16}/>{createOpen ? 'Cancel' : 'Add doctor'}</button>
          </div>
        </div>
        {createOpen && (
          <form onSubmit={createDoctor} className="doctor-edit-form" style={{ marginBottom: 18 }}>
            <select aria-label="Staff title" required value={newDoctor.title} onChange={(e) => setNewDoctor({ ...newDoctor, title: e.target.value })} style={inputStyle}>{STAFF_TITLES.map((title) => <option key={title} value={title}>{title}</option>)}</select>
            <input aria-label="Doctor name" required value={newDoctor.name} onChange={(e) => setNewDoctor({ ...newDoctor, name: e.target.value })} placeholder="Full name" style={inputStyle}/>
            <input aria-label="Doctor email" type="email" required value={newDoctor.email} onChange={(e) => setNewDoctor({ ...newDoctor, email: e.target.value })} placeholder="Email" style={inputStyle}/>
            <input aria-label="Doctor password" type="password" minLength={8} required value={newDoctor.password} onChange={(e) => setNewDoctor({ ...newDoctor, password: e.target.value })} placeholder="Temporary password" style={inputStyle}/>
            <input aria-label="Specialization" required value={newDoctor.specialization} onChange={(e) => setNewDoctor({ ...newDoctor, specialization: e.target.value })} placeholder="Specialization" style={inputStyle}/>
            <input aria-label="Qualification" value={newDoctor.qualification} onChange={(e) => setNewDoctor({ ...newDoctor, qualification: e.target.value })} placeholder="Qualification" style={inputStyle}/>
            <input aria-label="Medical registration number" value={newDoctor.licenseNumber} onChange={(e) => setNewDoctor({ ...newDoctor, licenseNumber: e.target.value })} placeholder="Medical registration/license number" style={inputStyle}/>
            <input aria-label="Years of experience" type="number" min="0" value={newDoctor.experienceYears} onChange={(e) => setNewDoctor({ ...newDoctor, experienceYears: e.target.value })} placeholder="Years of experience" style={inputStyle}/>
            <input aria-label="Languages" value={newDoctor.languages} onChange={(e) => setNewDoctor({ ...newDoctor, languages: e.target.value })} placeholder="Languages (comma separated)" style={inputStyle}/>
            <input aria-label="Phone" value={newDoctor.phone} onChange={(e) => setNewDoctor({ ...newDoctor, phone: e.target.value })} placeholder="Phone number" style={inputStyle}/>
            <input aria-label="Room number" value={newDoctor.roomNumber} onChange={(e) => setNewDoctor({ ...newDoctor, roomNumber: e.target.value })} placeholder="Room number" style={inputStyle}/>
            <select aria-label="Consultation type" value={newDoctor.consultationType} onChange={(e) => setNewDoctor({ ...newDoctor, consultationType: e.target.value })} style={inputStyle}><option>In-person</option><option>In-person and teleconsultation</option></select>
            <input aria-label="Appointment duration" type="number" min="5" max="240" value={newDoctor.appointmentDurationMinutes} onChange={(e) => setNewDoctor({ ...newDoctor, appointmentDurationMinutes: e.target.value })} placeholder="Appointment duration in minutes" style={inputStyle}/>
            <input aria-label="Maximum appointments per slot" type="number" min="1" max="20" value={newDoctor.maxAppointmentsPerSlot} onChange={(e) => setNewDoctor({ ...newDoctor, maxAppointmentsPerSlot: e.target.value })} placeholder="Maximum appointments per slot" style={inputStyle}/>
            <input aria-label="Credentials verified date" type="date" value={newDoctor.credentialsVerifiedAt} onChange={(e) => setNewDoctor({ ...newDoctor, credentialsVerifiedAt: e.target.value })} style={inputStyle}/>
            <input aria-label="Clinic join date" type="date" value={newDoctor.joinedAt} onChange={(e) => setNewDoctor({ ...newDoctor, joinedAt: e.target.value })} style={inputStyle}/>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={newDoctor.isPubliclyVisible} onChange={(e) => setNewDoctor({ ...newDoctor, isPubliclyVisible: e.target.checked })}/>Show publicly</label>
            <input aria-label="Professional biography" value={newDoctor.bio} onChange={(e) => setNewDoctor({ ...newDoctor, bio: e.target.value })} placeholder="Professional biography" style={{ ...inputStyle, gridColumn: '1 / -1' }}/>
            <div style={{ gridColumn: '1 / -1', color: 'var(--text-muted)' }}>Clinic: Atria Institute of Technology Campus Clinic</div>
            <button type="submit" className="btn btn-primary" disabled={creating}><Save size={16}/>{creating ? 'Creating...' : 'Create doctor'}</button>
          </form>
        )}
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
                {editingId === doc._id && <ModalPortal><div className="doctor-edit-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingId(null); }}><section className="doctor-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="doctor-edit-title" aria-describedby="doctor-edit-description">
                  <header className="doctor-edit-modal-header"><div className="doctor-edit-modal-icon"><Pencil size={19}/></div><div><span>CLINIC STAFF PROFILE</span><h2 id="doctor-edit-title">Edit clinician details</h2><p id="doctor-edit-description">Update profile information, clinic hours, and booking availability.</p></div><button type="button" className="doctor-edit-close" aria-label="Close edit form" onClick={() => setEditingId(null)}><X size={19}/></button></header>
                  <form onSubmit={saveEdit} className="doctor-edit-form doctor-edit-modal-form">
                  <select aria-label="Staff title" required value={editData.title} onChange={(e) => setEditData({ ...editData, title: e.target.value })} style={inputStyle}>{STAFF_TITLES.map((title) => <option key={title} value={title}>{title}</option>)}</select>
                  <input aria-label="Staff name" required value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} placeholder="Staff name" style={inputStyle}/>
                  <input aria-label="Doctor email" type="email" required value={editData.email} onChange={(e) => setEditData({ ...editData, email: e.target.value })} placeholder="Email" style={inputStyle}/>
                  <input aria-label="Specialization" required value={editData.specialization} onChange={(e) => setEditData({ ...editData, specialization: e.target.value })} placeholder="Specialization" style={inputStyle}/>
                  <input aria-label="Qualification" value={editData.qualification} onChange={(e) => setEditData({ ...editData, qualification: e.target.value })} placeholder="Qualification" style={inputStyle}/>
                  <input aria-label="Medical registration number" value={editData.licenseNumber} onChange={(e) => setEditData({ ...editData, licenseNumber: e.target.value })} placeholder="Medical registration/license number" style={inputStyle}/>
                  <label className="doctor-number-field"><span>Years of experience <small>Whole years in practice</small></span><input aria-label="Years of experience (years)" type="number" min="0" value={editData.experienceYears} onChange={(e) => setEditData({ ...editData, experienceYears: e.target.value })} style={inputStyle}/></label>
                  <input aria-label="Languages" value={editData.languages} onChange={(e) => setEditData({ ...editData, languages: e.target.value })} placeholder="Languages (comma separated)" style={inputStyle}/>
                  <input aria-label="Phone" value={editData.phone} onChange={(e) => setEditData({ ...editData, phone: e.target.value })} placeholder="Phone number" style={inputStyle}/>
                  <input aria-label="Room number" value={editData.roomNumber} onChange={(e) => setEditData({ ...editData, roomNumber: e.target.value })} placeholder="Room number" style={inputStyle}/>
                  <select aria-label="Consultation type" value={editData.consultationType} onChange={(e) => setEditData({ ...editData, consultationType: e.target.value })} style={inputStyle}><option>In-person</option><option>In-person and teleconsultation</option></select>
                  <label className="doctor-number-field"><span>Appointment duration <small>Minutes for each visit</small></span><input aria-label="Appointment duration (minutes)" type="number" min="5" max="240" value={editData.appointmentDurationMinutes} onChange={(e) => setEditData({ ...editData, appointmentDurationMinutes: e.target.value })} style={inputStyle}/></label>
                  <label className="doctor-number-field"><span>Patients per time slot <small>Maximum bookings in one slot</small></span><input aria-label="Maximum appointments per slot (patients)" type="number" min="1" max="20" value={editData.maxAppointmentsPerSlot} onChange={(e) => setEditData({ ...editData, maxAppointmentsPerSlot: e.target.value })} style={inputStyle}/></label>
                  <input aria-label="Credentials verified date" type="date" value={editData.credentialsVerifiedAt} onChange={(e) => setEditData({ ...editData, credentialsVerifiedAt: e.target.value })} style={inputStyle}/>
                  <input aria-label="Clinic join date" type="date" value={editData.joinedAt} onChange={(e) => setEditData({ ...editData, joinedAt: e.target.value })} style={inputStyle}/>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={editData.isPubliclyVisible} onChange={(e) => setEditData({ ...editData, isPubliclyVisible: e.target.checked })}/>Show publicly</label>
                  <input aria-label="Professional biography" value={editData.bio} onChange={(e) => setEditData({ ...editData, bio: e.target.value })} placeholder="Professional biography" style={{ ...inputStyle, gridColumn: '1 / -1' }}/>
                  <div style={{ gridColumn: '1 / -1', color: 'var(--text-muted)' }}>Clinic: Atria Institute of Technology Campus Clinic</div>
                  <div className="doctor-edit-section"><div className="doctor-edit-section-heading"><strong>Available days</strong><p>Select every day the clinician accepts appointments.</p></div><div className="doctor-edit-day-list">{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((day) => <label className="doctor-edit-day-toggle" key={day}><input type="checkbox" checked={editData.availableDays?.includes(day)} onChange={() => setEditData({ ...editData, availableDays: editData.availableDays.includes(day) ? editData.availableDays.filter((item) => item !== day) : [...editData.availableDays, day] })}/><span>{day}</span></label>)}</div></div>
                  <div className="doctor-edit-section"><div className="doctor-edit-section-heading"><strong>Leave and clinic holidays</strong><p>Block dates when this clinician is unavailable.</p></div><div className="doctor-edit-date-list">{(editData.unavailableDates || []).length ? editData.unavailableDates.map((date) => <span key={date} className="doctor-record-chip">{date}<button type="button" aria-label={`Remove unavailable date ${date}`} onClick={() => setEditData({ ...editData, unavailableDates: editData.unavailableDates.filter((item) => item !== date) })}>×</button></span>) : <small className="doctor-edit-empty-note">No leave dates blocked.</small>}</div><div className="doctor-edit-date-actions"><label>Add an unavailable date<input type="date" aria-label="Add unavailable date" value={newClosedDate} onChange={(e) => setNewClosedDate(e.target.value)} style={{ ...inputStyle, maxWidth: 240 }}/></label><button type="button" className="btn btn-outline" disabled={!newClosedDate} onClick={() => { if (newClosedDate && !editData.unavailableDates.includes(newClosedDate)) setEditData({ ...editData, unavailableDates: [...editData.unavailableDates, newClosedDate].sort() }); setNewClosedDate(''); }}>Block date</button></div></div>
                  <div className="doctor-edit-section"><div className="doctor-edit-section-heading doctor-edit-slot-heading"><div><strong>Appointment slots</strong><p>Add the one-hour times patients can book.</p></div><span>{editData.timeSlots?.length || 0} selected</span></div><div className="doctor-edit-slot-list">{(editData.timeSlots || []).length ? editData.timeSlots.map((slot) => <span key={slot} className="doctor-edit-slot-chip">{slot}<button type="button" aria-label={`Remove ${slot}`} onClick={() => setEditData({ ...editData, timeSlots: editData.timeSlots.filter((item) => item !== slot) })}>×</button></span>) : <small className="doctor-edit-empty-note">No appointment slots added yet.</small>}</div><label className="doctor-edit-slot-select">Add a time slot<select aria-label="Choose appointment slots" value="" onChange={(e) => { const slot = e.target.value; if (slot && !editData.timeSlots.includes(slot)) setEditData({ ...editData, timeSlots: [...editData.timeSlots, slot].sort((a,b)=>a.localeCompare(b)) }); }} style={{ ...inputStyle, maxWidth: 360 }}><option value="" disabled>Choose an available time</option>{ONE_HOUR_SLOTS.map((slot) => <option key={slot} value={slot} disabled={editData.timeSlots?.includes(slot)}>{slot}</option>)}</select></label></div>
                  <div className="doctor-edit-modal-footer"><button type="button" className="btn btn-outline" onClick={() => setEditingId(null)}>Cancel</button><button type="submit" className="btn btn-primary"><Save size={16}/> Save changes</button></div>
                  </form>
                </section></div></ModalPortal>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
