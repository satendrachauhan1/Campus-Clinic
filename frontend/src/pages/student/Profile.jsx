import { useState } from 'react';
import axiosInstance from '../../api/axiosInstance';
import FormDisclosure from '../../components/FormDisclosure';
import { useAuth } from '../../context/AuthContext';
import FeedbackDialog from '../../components/FeedbackDialog';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [formData, setFormData] = useState({
    name: user?.name || '',
    studentId: user?.studentId || '',
    department: user?.department || '',
    phone: user?.phone || '',
    bloodGroup: user?.bloodGroup || '',
    remindersEmail: user?.remindersEmail !== false,
    remindersInApp: user?.remindersInApp !== false,
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [passwordData, setPasswordData] = useState({ currentPassword: '', newPassword: '' });
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.put('/auth/password', passwordData);
      setPasswordData({ currentPassword: '', newPassword: '' });
      setDialog({ open: true, type: 'success', title: 'Password changed', message: 'Your password has been updated.' });
    } catch (err) { setDialog({ open: true, type: 'error', title: 'Password not changed', message: err.response?.data?.message || 'Could not update password.' }); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setSaving(true);

    try {
      const { data } = await axiosInstance.put('/auth/profile', formData);
      updateUser(data.user);
      setMessage('Profile updated successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '0.65rem',
    borderRadius: '8px',
    border: '1px solid var(--border)',
    marginTop: '0.3rem',
  };

  return (
    <div>
      <div className="page-header">
        <h1>Student Profile</h1>
        <p>Manage your profile, contact information, and appointment reminders.</p>
      </div>

      <div className="card" style={{ maxWidth: '600px' }}>
        {message && (
          <div className="profile-form-success" style={{ background: '#dcfce7', color: '#15803d', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem' }}>
            {message}
          </div>
        )}
        {error && (
          <div className="profile-form-error" style={{ background: '#fee2e2', color: '#b91c1c', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <FormDisclosure label="Edit profile">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Email (Read-Only)</label>
            <input type="email" value={user?.email || ''} disabled style={{ ...inputStyle, background: '#f1f5f9' }} />
          </div>

          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Full Name</label>
            <input name="name" type="text" required value={formData.name} onChange={handleChange} style={inputStyle} />
          </div>

          <div className="mobile-stack-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Student ID / USN</label>
              <input name="studentId" type="text" value={formData.studentId} onChange={handleChange} style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Department</label>
              <input name="department" type="text" value={formData.department} onChange={handleChange} style={inputStyle} />
            </div>
          </div>

          <fieldset style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}><legend style={{ fontWeight: 600, padding: '0 6px' }}>Appointment reminder preferences</legend><label style={{ display: 'flex', gap: 8, marginBottom: 8 }}><input type="checkbox" checked={Boolean(formData.remindersEmail)} onChange={(e) => setFormData({ ...formData, remindersEmail: e.target.checked })}/>Email reminders</label><label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={Boolean(formData.remindersInApp)} onChange={(e) => setFormData({ ...formData, remindersInApp: e.target.checked })}/>In-app reminders</label></fieldset>

          <div className="mobile-stack-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Phone Number</label>
              <input name="phone" type="tel" value={formData.phone} onChange={handleChange} style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Blood Group</label>
              <select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange} style={inputStyle}>
                <option value="">Select Blood Group</option>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            {saving ? 'Saving Changes...' : 'Save Profile'}
          </button>
        </form>
        </FormDisclosure>
      </div>
      <section className="card" style={{ maxWidth: 600, marginTop: 20 }}><h2 style={{ fontSize: '1.1rem', marginBottom: 12 }}>Change password</h2><FormDisclosure label="Change password"><form onSubmit={changePassword} style={{ display: 'grid', gap: 12 }}><input aria-label="Current password" type="password" required placeholder="Current password" value={passwordData.currentPassword} onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })} style={inputStyle}/><input aria-label="New password" type="password" minLength={8} required placeholder="New password (at least 8 characters)" value={passwordData.newPassword} onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })} style={inputStyle}/><button className="btn btn-primary" style={{ justifySelf: 'start' }}>Update password</button></form></FormDisclosure></section>
      <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))}/>
    </div>
  );
}
