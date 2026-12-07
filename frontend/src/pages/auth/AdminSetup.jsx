import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, LockKeyhole, Mail, UserRound } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from './AuthLayout';

export default function AdminSetup() {
  const [form, setForm] = useState({ name: '', email: '', password: '', setupKey: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault(); setError(''); setSaving(true);
    try { const { data } = await axiosInstance.post('/auth/setup-admin', form); login(data.token, data.user); navigate('/admin/dashboard'); }
    catch (err) { setError(err.response?.data?.message || 'Admin setup failed. Check your details and try again.'); }
    finally { setSaving(false); }
  };
  return <AuthLayout className="auth-utility-page"><section className="auth-card-content" aria-labelledby="admin-setup-title"><span className="auth-form-eyebrow"><KeyRound size={14}/> ONE-TIME SETUP</span><h2 id="admin-setup-title">Create the first administrator</h2><p className="auth-form-intro">This setup is available only until an administrator account has been created.</p>{error && <p role="alert" className="auth-feedback is-error">{error}</p>}<form className="auth-form" onSubmit={submit}><label className="auth-field"><span>Administrator name</span><span className="auth-control"><UserRound size={17}/><input name="name" type="text" required autoComplete="name" value={form.name} onChange={update} placeholder="Full name"/></span></label><label className="auth-field"><span>Email address</span><span className="auth-control"><Mail size={17}/><input name="email" type="email" required autoComplete="email" value={form.email} onChange={update} placeholder="admin@campus.edu"/></span></label><label className="auth-field"><span>Password</span><span className="auth-control"><LockKeyhole size={17}/><input name="password" type="password" minLength={8} required autoComplete="new-password" value={form.password} onChange={update} placeholder="At least 8 characters"/></span></label><label className="auth-field"><span>One-time setup key</span><span className="auth-control"><KeyRound size={17}/><input name="setupKey" type="password" required autoComplete="off" value={form.setupKey} onChange={update} placeholder="Enter setup key"/></span></label><button className="auth-submit" disabled={saving}>{saving ? 'Creating administrator…' : 'Create administrator'} <ArrowRight size={17}/></button></form><p className="auth-switch-copy">Already set up? <Link to="/login?portal=admin">Administrator sign in</Link></p></section></AuthLayout>;
}
