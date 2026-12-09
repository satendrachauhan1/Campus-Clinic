import { useEffect, useState } from 'react';
import { Megaphone, Pencil, Trash2, X } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import FeedbackDialog from '../../components/FeedbackDialog';
import FormDisclosure from '../../components/FormDisclosure';
import AdminModuleHeader from '../../components/AdminModuleHeader';
import ModalPortal from '../../components/ModalPortal';

const emptyDraft = { title: '', message: '', type: 'Notice', endsAt: '' };

export default function ManageAnnouncements() {
  const [announcements, setAnnouncements] = useState([]);
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });

  const loadAnnouncements = async () => {
    try { const { data } = await axiosInstance.get('/admin/announcements'); setAnnouncements(data.announcements || []); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Could not load announcements', message: error.response?.data?.message || 'Please try again.' }); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadAnnouncements(); }, []);

  const submit = async (event) => {
    event.preventDefault(); setSaving(true);
    try {
      const { data } = editingId
        ? await axiosInstance.put(`/admin/announcements/${editingId}`, draft)
        : await axiosInstance.post('/admin/announcements', draft);
      setAnnouncements((items) => editingId ? items.map((item) => item._id === editingId ? data.announcement : item) : [data.announcement, ...items]);
      setDraft(emptyDraft); setEditingId(null);
      setDialog({ open: true, type: 'success', title: editingId ? 'Announcement updated' : 'Announcement published', message: 'The home page will show this update while it is active.' });
    } catch (error) { setDialog({ open: true, type: 'error', title: 'Could not save announcement', message: error.response?.data?.message || 'Please check the details and try again.' }); }
    finally { setSaving(false); }
  };

  const edit = (item) => {
    setEditingId(item._id);
    setDraft({ title: item.title, message: item.message, type: item.type, endsAt: item.endsAt ? new Date(item.endsAt).toISOString().slice(0, 10) : '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleActive = async (item) => {
    try { const { data } = await axiosInstance.put(`/admin/announcements/${item._id}`, { isActive: !item.isActive }); setAnnouncements((items) => items.map((row) => row._id === item._id ? data.announcement : row)); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Could not update announcement', message: error.response?.data?.message || 'Please try again.' }); }
  };

  const remove = async () => {
    if (!deleteTarget || deleteConfirmation !== 'DELETE') return;
    try { await axiosInstance.delete(`/admin/announcements/${deleteTarget._id}`); setAnnouncements((items) => items.filter((item) => item._id !== deleteTarget._id)); setDeleteTarget(null); setDeleteConfirmation(''); setDialog({ open: true, type: 'success', title: 'Announcement removed', message: 'It is no longer available on the home page.' }); }
    catch (error) { setDialog({ open: true, type: 'error', title: 'Could not remove announcement', message: error.response?.data?.message || 'Please try again.' }); }
  };

  return <div className="announcement-admin-page">
    <AdminModuleHeader Icon={Megaphone} eyebrow="CAMPUS COMMUNICATIONS" title="Clinic announcements" description="Publish clinic notices, closures, and health events for the public home page." metrics={[
      { label: 'Total notices', value: announcements.length, Icon: Megaphone },
      { label: 'Published', value: announcements.filter((item) => item.isActive).length, Icon: Megaphone },
      { label: 'Paused', value: announcements.filter((item) => !item.isActive).length, Icon: X },
    ]}/>
    <section className="card announcement-form-card"><h2><Megaphone size={20}/> {editingId ? 'Edit announcement' : 'Create an announcement'}</h2><FormDisclosure label={editingId ? 'Edit announcement' : 'Create announcement'} defaultOpen={Boolean(editingId)}><form onSubmit={submit} className="announcement-form">
      <label>Title<input required maxLength={100} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="For example: Clinic holiday hours"/></label>
      <label>Type<select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}><option>Notice</option><option>Closure</option><option>Health event</option></select></label>
      <label className="announcement-message-field">Message<textarea required maxLength={1000} rows={4} value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} placeholder="Share the details students need to know."/></label>
      <label>Show through (optional)<input type="date" value={draft.endsAt} onChange={(event) => setDraft({ ...draft, endsAt: event.target.value })}/></label>
      <div className="announcement-form-actions"><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Publish announcement'}</button>{editingId && <button type="button" className="btn btn-outline" onClick={() => { setEditingId(null); setDraft(emptyDraft); }}>Cancel edit</button>}</div>
    </form></FormDisclosure></section>
    <section className="announcement-admin-list"><div className="announcement-admin-heading"><h2>All announcements</h2><span>{announcements.length} total</span></div>
      {loading ? <p role="status" className="card">Loading announcements…</p> : announcements.length ? <div className="announcement-admin-grid">{announcements.map((item) => <article className="card announcement-admin-card" key={item._id}><div className="announcement-admin-card-top"><span className={`announcement-type announcement-${item.type.toLowerCase().replace(' ', '-')}`}>{item.type}</span><span className={item.isActive ? 'announcement-status active' : 'announcement-status'}>{item.isActive ? 'Active' : 'Paused'}</span></div><h3>{item.title}</h3><p>{item.message}</p><small>{item.endsAt ? `Shown through ${new Date(item.endsAt).toLocaleDateString()}` : 'No expiration date'}</small><div className="announcement-admin-actions"><button className="btn btn-outline" type="button" onClick={() => edit(item)}><Pencil size={15}/> Edit</button><button className="btn btn-outline" type="button" onClick={() => toggleActive(item)}>{item.isActive ? 'Pause' : 'Publish'}</button><button className="btn btn-outline announcement-delete-button" type="button" onClick={() => { setDeleteTarget(item); setDeleteConfirmation(''); }}><Trash2 size={15}/> Delete</button></div></article>)}</div> : <div className="card announcement-empty">No announcements yet. Published notices appear on the home page.</div>}
    </section>
    <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))}/>
    {deleteTarget && <ModalPortal><div className="feedback-backdrop"><section className="feedback-dialog error" role="alertdialog" aria-modal="true" aria-labelledby="announcement-delete-title"><button className="feedback-close" type="button" onClick={() => setDeleteTarget(null)} aria-label="Close delete confirmation"><X size={20}/></button><Trash2 className="feedback-icon" size={56}/><h2 id="announcement-delete-title">Delete this announcement?</h2><p>Type <strong>DELETE</strong> to permanently remove “{deleteTarget.title}”.</p><input autoFocus aria-label="Type DELETE to confirm" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} placeholder="Type DELETE"/><div className="portal-dialog-actions"><button className="btn btn-outline" type="button" onClick={() => setDeleteTarget(null)}>Cancel</button><button className="btn btn-primary announcement-confirm-delete" type="button" disabled={deleteConfirmation !== 'DELETE'} onClick={remove}>Delete permanently</button></div></section></div></ModalPortal>}
  </div>;
}
