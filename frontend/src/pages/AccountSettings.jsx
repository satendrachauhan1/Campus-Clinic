import { useEffect, useState } from 'react';
import { Stethoscope, UserRound } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import FormDisclosure from '../components/FormDisclosure';
import { useAuth } from '../context/AuthContext';

const inputStyle = {
  width: '100%',
  padding: '0.65rem',
  borderRadius: '8px',
  border: '1px solid var(--border)',
  marginTop: '0.3rem',
};

export default function AccountSettings({ role }) {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [profilePicture, setProfilePicture] = useState('');
  const [doctorBio, setDoctorBio] = useState('');
  const [doctorLanguages, setDoctorLanguages] = useState('');
  const [doctorPhone, setDoctorPhone] = useState('');
  const [consultationType, setConsultationType] = useState('In-person');
  const [loading, setLoading] = useState(role === 'doctor');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });

  useEffect(() => {
    if (role !== 'doctor') return undefined;
    let active = true;
    axiosInstance.get('/doctors/me')
      .then(({ data }) => {
        if (!active) return;
        setName(data.profile.user?.name || user?.name || '');
        setProfilePicture(data.profile.profilePicture || '');
        setDoctorBio(data.profile.bio || '');
        setDoctorLanguages((data.profile.languages || []).join(', '));
        setDoctorPhone(data.profile.phone || '');
        setConsultationType(data.profile.consultationType || 'In-person');
      })
      .catch((error) => {
        if (active) setProfileError(error.response?.data?.message || 'Could not load your doctor profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [role, user?.name]);

  const handlePictureChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProfileError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfileError('Choose a JPG, PNG, or WebP image.');
      event.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileError('The profile picture must be 2 MB or smaller.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProfilePicture(String(reader.result));
    reader.onerror = () => setProfileError('The selected image could not be read.');
    reader.readAsDataURL(file);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileMessage('');
    setProfileError('');
    try {
      if (role === 'doctor') {
        const { data } = await axiosInstance.put('/doctors/profile', {
          name,
          profilePicture,
          bio: doctorBio,
          languages: doctorLanguages.split(',').map((item) => item.trim()).filter(Boolean),
          phone: doctorPhone,
          consultationType,
        });
        updateUser({ ...user, ...data.profile.user, role: 'doctor' });
        setName(data.profile.user?.name || name);
        setProfilePicture(data.profile.profilePicture || '');
      } else {
        const { data } = await axiosInstance.put('/auth/profile', { name });
        updateUser(data.user);
      }
      setProfileMessage('Profile settings saved successfully.');
    } catch (error) {
      setProfileError(error.response?.data?.message || 'Could not save your profile settings.');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    setPasswordMessage('');
    setPasswordError('');
    try {
      await axiosInstance.put('/auth/password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      setPasswordMessage('Password updated successfully.');
    } catch (error) {
      setPasswordError(error.response?.data?.message || 'Could not update your password.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) return <p style={{ color: 'var(--text-muted)' }}>Loading profile settings...</p>;

  return (
    <div>
      <div className="page-header">
        <h1>Profile Settings</h1>
        <p>Update your account details and change your password.</p>
      </div>

      <section className="card account-settings-card">
        <h2 className="account-settings-heading"><UserRound size={20} /> Profile details</h2>
        {profileMessage && <p className="account-settings-message" role="status">{profileMessage}</p>}
        {profileError && <p className="account-settings-error" role="alert">{profileError}</p>}
        <FormDisclosure label="Edit profile details">
        <form onSubmit={saveProfile} className="account-settings-form">
          <label>
            Email
            <input type="email" value={user?.email || ''} disabled style={{ ...inputStyle, background: '#f1f5f9' }} />
          </label>
          <label>
            Full name
            <input type="text" required value={name} onChange={(event) => setName(event.target.value)} style={inputStyle} />
          </label>
          {role === 'doctor' && (
            <>
              <label>
                Phone number
                <input type="tel" value={doctorPhone} onChange={(event) => setDoctorPhone(event.target.value)} style={inputStyle} />
              </label>
              <label>
                Languages
                <input type="text" value={doctorLanguages} onChange={(event) => setDoctorLanguages(event.target.value)} placeholder="English, Kannada, Hindi" style={inputStyle} />
              </label>
              <label>
                Consultation type
                <select value={consultationType} onChange={(event) => setConsultationType(event.target.value)} style={inputStyle}>
                  <option>In-person</option>
                  <option>In-person and teleconsultation</option>
                </select>
              </label>
              <label>
                Professional biography
                <textarea value={doctorBio} onChange={(event) => setDoctorBio(event.target.value)} maxLength={2000} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
              </label>
            </>
          )}
          {role === 'doctor' && (
            <div className="account-doctor-picture">
              <div className="account-doctor-picture-preview">
                {profilePicture ? <img src={profilePicture} alt="Doctor profile preview" /> : <Stethoscope size={30} aria-hidden="true" />}
              </div>
              <div>
                <label htmlFor="doctor-profile-picture">Profile picture</label>
                {!profilePicture && (
                  <>
                    <input id="doctor-profile-picture" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePictureChange} />
                    <small>JPG, PNG, or WebP. Maximum file size: 2 MB.</small>
                  </>
                )}
                {profilePicture && <button type="button" className="btn btn-outline account-remove-picture" onClick={() => setProfilePicture('')}>Remove picture</button>}
              </div>
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={savingProfile}>
            {savingProfile ? 'Saving...' : 'Save profile'}
          </button>
        </form>
        </FormDisclosure>
      </section>

      <section className="card account-settings-card">
        <h2 className="account-settings-heading">Change password</h2>
        <p className="account-settings-description">Enter your current password and choose a new password with at least 8 characters.</p>
        {passwordMessage && <p className="account-settings-message" role="status">{passwordMessage}</p>}
        {passwordError && <p className="account-settings-error" role="alert">{passwordError}</p>}
        <FormDisclosure label="Change password">
        <form onSubmit={changePassword} className="account-settings-form">
          <label>
            Current password
            <input type="password" autoComplete="current-password" required value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} style={inputStyle} />
          </label>
          <label>
            New password
            <input type="password" autoComplete="new-password" minLength={8} required value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} style={inputStyle} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={savingPassword}>
            {savingPassword ? 'Updating...' : 'Update password'}
          </button>
        </form>
        </FormDisclosure>
      </section>
    </div>
  );
}
