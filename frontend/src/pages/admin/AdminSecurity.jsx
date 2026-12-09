import { useEffect, useState } from 'react';
import { UserRoundCog, History, UserPlus, X, Trash2 } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import FeedbackDialog from '../../components/FeedbackDialog';
import AdminModuleHeader from '../../components/AdminModuleHeader';
import { ShieldCheck } from 'lucide-react';
import ModalPortal from '../../components/ModalPortal';

const ACCOUNT_ROLES = [
  { value: 'doctor', label: 'Doctors' },
  { value: 'student', label: 'Students' },
  { value: 'admin', label: 'Admins' },
];

export default function AdminSecurity() {
  const [accounts, setAccounts] = useState([]);
  const [logs, setLogs] = useState([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [filterText, setFilterText] = useState('');
  const [activeRole, setActiveRole] = useState('doctor');
  const [createAdminOpen, setCreateAdminOpen] = useState(false);
  const [target, setTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteStep, setDeleteStep] = useState('confirm');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '' });
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });

  const load = async () => {
    try {
      const [accountRes, logRes] = await Promise.all([
        axiosInstance.get('/admin/accounts'),
        axiosInstance.get('/admin/audit-logs', { params: { from: from || undefined, to: to || undefined, limit: 100 } }),
      ]);
      setAccounts(accountRes.data.users || []);
      setLogs(logRes.data.logs || []);
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Could not load security records', message: err.response?.data?.message || 'Please refresh and try again.' });
    }
  };

  useEffect(() => { load(); }, [from, to]);

  const toggle = async () => {
    if (!target) return;
    try {
      const active = !target.isActive;
      await axiosInstance.patch(`/admin/accounts/${target._id}/status`, { isActive: active });
      setTarget(null);
      await load();
      setDialog({ open: true, type: 'success', title: 'Account access updated', message: `${target.name}'s account is now ${active ? 'active' : 'disabled'}.` });
    } catch (err) {
      setTarget(null);
      setDialog({ open: true, type: 'error', title: 'Access change failed', message: err.response?.data?.message || 'Could not change account access.' });
    }
  };

  const createAdmin = async (event) => {
    event.preventDefault();
    try {
      const { data } = await axiosInstance.post('/admin/accounts/admin', adminForm);
      setAdminForm({ name: '', email: '', password: '' });
      setCreateAdminOpen(false);
      await load();
      setDialog({ open: true, type: 'success', title: 'Administrator created', message: `${data.user.name} can now sign in to the admin portal.` });
    } catch (err) {
      setDialog({ open: true, type: 'error', title: 'Could not create administrator', message: err.response?.data?.message || 'Please try again.' });
    }
  };

  const deleteAccount = async () => {
    if (!deleteTarget || deleteConfirmation !== 'DELETE') return;
    setDeleting(true);
    try {
      await axiosInstance.delete(`/admin/accounts/${deleteTarget._id}`, { data: { confirmation: deleteConfirmation } });
      setAccounts((current) => current.filter((account) => account._id !== deleteTarget._id));
      setDeleteTarget(null);
      setDeleteConfirmation('');
      setDialog({ open: true, type: 'success', title: 'Account deleted', message: `${deleteTarget.name}'s account was permanently deleted.` });
      load();
    } catch (err) {
      setDeleteTarget(null);
      setDeleteConfirmation('');
      setDialog({ open: true, type: 'error', title: 'Could not delete account', message: err.response?.data?.message || 'Please try again.' });
    } finally { setDeleting(false); }
  };

  const visibleAccounts = accounts.filter((user) =>
    user.role === activeRole &&
    `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div>
      <AdminModuleHeader Icon={ShieldCheck} eyebrow="ACCESS & AUDIT" title="Security & activity" description="Manage sign-in access and review important account and clinic changes." metrics={[
        { label: 'Managed accounts', value: accounts.length, Icon: UserRoundCog },
        { label: 'Awaiting approval', value: accounts.filter((account) => account.approvalRequired).length, Icon: UserPlus },
        { label: 'Recent audit events', value: logs.length, Icon: History },
      ]}/>

      <section className="card admin-access-card">
        <div className="admin-access-heading">
          <h2><UserRoundCog size={20} />Account access</h2>
          {!createAdminOpen && (
            <button type="button" className="btn btn-primary" onClick={() => setCreateAdminOpen(true)}>
              <UserPlus size={17} />Create admin account
            </button>
          )}
        </div>

        {createAdminOpen && (
          <div className="admin-create-panel">
            <button
              type="button"
              className="admin-create-close"
              onClick={() => setCreateAdminOpen(false)}
              aria-label="Close create admin account form"
              title="Close form"
            >
              <X size={20} />
            </button>
            <h3>Create administrator account</h3>
            <form onSubmit={createAdmin} className="admin-create-form">
              <input aria-label="New administrator name" placeholder="New administrator name" required value={adminForm.name} onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })} />
              <input aria-label="New administrator email" type="email" placeholder="Administrator email" required value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} />
              <input aria-label="Temporary password" type="password" minLength={8} placeholder="Temporary password (8+)" required value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} />
              <button type="submit" className="btn btn-primary">Create account</button>
            </form>
          </div>
        )}

        <div className="admin-account-tabs" role="tablist" aria-label="Account access by role">
          {ACCOUNT_ROLES.map(({ value, label }) => {
            const count = accounts.filter((user) => user.role === value).length;
            return (
              <button
                type="button"
                key={value}
                role="tab"
                aria-selected={activeRole === value}
                className={activeRole === value ? 'active' : ''}
                onClick={() => { setActiveRole(value); setFilterText(''); }}
              >
                {label}<span>{count}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" className="admin-account-panel">
          <input
            aria-label={`Search ${activeRole} accounts`}
            placeholder={`Search ${activeRole} accounts by name or email`}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            className="admin-account-search"
          />
          <div className="admin-account-list">
            {visibleAccounts.map((user) => (
              <article key={user._id} className="admin-account-row">
                <div>
                  <strong>{user.name}</strong>
                  <div className="admin-account-meta">{user.email} · {user.role}</div>
                </div>
                <div className="admin-account-actions">
                  <span className={`badge ${user.isActive ? 'badge-approved' : 'badge-cancelled'}`}>{user.isActive ? 'Active' : user.approvalRequired ? 'Awaiting approval' : 'Disabled'}</span>
                  <button type="button" className="btn btn-outline" onClick={() => setTarget(user)}>{user.isActive ? 'Disable access' : user.approvalRequired ? 'Approve account' : 'Restore access'}</button>
                  <button type="button" className="btn btn-outline admin-delete-account-button" onClick={() => { setDeleteTarget(user); setDeleteStep('confirm'); setDeleteConfirmation(''); }}><Trash2 size={15}/>Delete</button>
                </div>
              </article>
            ))}
            {!visibleAccounts.length && <p className="admin-account-empty">No matching {activeRole} accounts.</p>}
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="admin-audit-heading"><History size={20} />Audit history</h2>
        <div className="admin-audit-filters">
          <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        {logs.length ? (
          <div className="admin-audit-list">
            {logs.map((log) => (
              <article key={log._id}>
                <strong>{log.summary}</strong>
                <div>{log.actor?.name || log.actorEmail || 'System'} · {log.action} · {new Date(log.createdAt).toLocaleString()}</div>
              </article>
            ))}
          </div>
        ) : <p className="admin-account-empty">No audit activity for this date range.</p>}
      </section>

      {target && <FeedbackDialog open type="confirm" title={`${target.isActive ? 'Disable' : 'Restore'} account access?`} message={`${target.name} will ${target.isActive ? 'no longer be able to sign in' : 'be able to sign in again'}.`} confirmLabel={target.isActive ? 'Disable access' : 'Restore access'} onClose={() => setTarget(null)} onConfirm={toggle} />}
      {deleteTarget && <ModalPortal><div className="feedback-backdrop"><section className="feedback-dialog error admin-delete-account-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-account-title" aria-describedby="delete-account-message"><button className="feedback-close" type="button" onClick={() => { setDeleteTarget(null); setDeleteConfirmation(''); setDeleteStep('confirm'); }} aria-label="Close delete confirmation"><X size={20}/></button><Trash2 className="feedback-icon" size={58}/>{deleteStep === 'confirm' ? <><h2 id="delete-account-title">Are you sure you want to delete this user?</h2><p id="delete-account-message">Delete <strong>{deleteTarget.name}</strong> ({deleteTarget.email})? You’ll be asked to confirm again before anything is removed.</p><div className="portal-dialog-actions"><button type="button" className="btn btn-outline" onClick={() => { setDeleteTarget(null); setDeleteStep('confirm'); }}>No, keep user</button><button type="button" className="btn btn-danger" onClick={() => setDeleteStep('verify')}>Yes, continue</button></div></> : <><h2 id="delete-account-title">Confirm permanent deletion</h2><p id="delete-account-message">Accounts with appointment history are protected. Type <strong>DELETE</strong> to permanently remove this account.</p><input autoFocus aria-label="Type DELETE to confirm user deletion" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} placeholder="Type DELETE" autoComplete="off"/><div className="portal-dialog-actions"><button type="button" className="btn btn-outline" disabled={deleting} onClick={() => { setDeleteTarget(null); setDeleteConfirmation(''); setDeleteStep('confirm'); }}>Cancel</button><button type="button" className="btn btn-danger" disabled={deleteConfirmation !== 'DELETE' || deleting} onClick={deleteAccount}>{deleting ? 'Deleting…' : 'Delete permanently'}</button></div></>}</section></div></ModalPortal>}
      <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))} />
    </div>
  );
}
