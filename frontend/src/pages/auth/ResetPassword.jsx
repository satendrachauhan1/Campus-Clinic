import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import AuthLayout from './AuthLayout';

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setError('');
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try { await axiosInstance.post('/auth/password/reset', { token, password }); navigate('/login?passwordReset=1', { replace: true }); }
    catch (err) { setError(err.response?.data?.message || 'This reset link could not be used.'); }
    finally { setBusy(false); }
  };
  return <AuthLayout className="auth-utility-page"><section className="auth-card-content" aria-labelledby="reset-title"><span className="auth-form-eyebrow"><ShieldCheck size={14}/> ACCOUNT RECOVERY</span><h2 id="reset-title">Choose a new password</h2><p className="auth-form-intro">Use at least 8 characters. This reset link can only be used once.</p>{error && <p role="alert" className="auth-feedback is-error">{error}</p>}<form className="auth-form" onSubmit={submit}><label className="auth-field"><span>New password</span><span className="auth-control"><LockKeyhole size={17}/><input type="password" minLength={8} required autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/></span></label><label className="auth-field"><span>Confirm password</span><span className="auth-control"><LockKeyhole size={17}/><input type="password" minLength={8} required autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="Enter it again"/></span></label><button className="auth-submit" disabled={busy}>{busy ? 'Updating…' : 'Set new password'} <ArrowRight size={17}/></button></form><Link className="auth-back-home" to="/login"><ArrowLeft size={14}/> Back to sign in</Link></section></AuthLayout>;
}
