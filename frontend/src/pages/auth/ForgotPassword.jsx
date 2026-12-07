import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Mail, ShieldCheck } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import AuthLayout from './AuthLayout';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try { const { data } = await axiosInstance.post('/auth/password/forgot', { email }); setMessage(data.message); }
    catch (err) { setError(err.response?.data?.message || 'Could not request a reset link.'); }
    finally { setBusy(false); }
  };
  return <AuthLayout className="auth-utility-page"><section className="auth-card-content" aria-labelledby="forgot-title"><span className="auth-form-eyebrow"><ShieldCheck size={14}/> ACCOUNT RECOVERY</span><h2 id="forgot-title">Reset your password</h2><p className="auth-form-intro">Enter your account email and we’ll send a secure, time-limited reset link.</p>{message && <p role="status" className="auth-feedback is-success">{message}</p>}{error && <p role="alert" className="auth-feedback is-error">{error}</p>}<form className="auth-form" onSubmit={submit}><label className="auth-field"><span>Email address</span><span className="auth-control"><Mail size={17}/><input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@campus.edu"/></span></label><button className="auth-submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'} <ArrowRight size={17}/></button></form><Link className="auth-back-home" to="/login"><ArrowLeft size={14}/> Back to sign in</Link></section></AuthLayout>;
}
