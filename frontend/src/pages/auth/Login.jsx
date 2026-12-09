import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from './AuthLayout';

const portalNames = { student: 'Student', doctor: 'Doctor', admin: 'Administrator' };

export default function Login() {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const portal = searchParams.get('portal') || '';
  const registered = searchParams.get('registered') === '1';
  const approvalPending = searchParams.get('pending') === '1';
  const passwordReset = searchParams.get('passwordReset') === '1';
  const requestedRedirect = searchParams.get('redirect') || '';
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await axiosInstance.post('/auth/login', { email: email.trim().toLowerCase(), password });
      if (portal && data.user.role !== portal) {
        setError(`This account belongs to the ${portalNames[data.user.role] || data.user.role} portal. Please use its sign-in page.`);
        return;
      }
      login(data.token, data.user);
      const safeStudentBooking = data.user.role === 'student' && portal === 'student' && /^\/student\/book(?:\?.*)?$/.test(requestedRedirect);
      navigate(safeStudentBooking ? requestedRedirect : `/${data.user.role}/dashboard`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'We could not sign you in with those details. Check your email and password and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout className="auth-login-page">
      <section className="auth-card-content" aria-labelledby="login-title">
        <span className="auth-form-eyebrow"><ShieldCheck size={14} /> SECURE CLINIC ACCESS</span>
        <h2 id="login-title">Welcome Back</h2>
        <p className="auth-form-intro">Sign in to your campus healthcare account.</p>

        {registered && <div role="status" className={`auth-feedback ${approvalPending ? 'is-pending' : 'is-success'}`}>{approvalPending ? 'Registration received. Your clinic administrator must approve the account before you can sign in.' : 'Registration complete. Sign in with your student account.'}</div>}
        {passwordReset && <div role="status" className="auth-feedback is-success">Your password has been reset successfully. Please sign in with your new password.</div>}
        {error && <div role="alert" className="auth-feedback is-error">{error}</div>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-field"><span>Email address</span><span className="auth-control"><Mail size={17}/><input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@campus.edu" /></span></label>
          <label className="auth-field"><span>Password</span><span className="auth-control"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /><button type="button" className="auth-password-toggle" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label>
          <div className="auth-form-options">
            <label className="auth-remember"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /> Remember me</label>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <button type="submit" className="auth-submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign In'} {!submitting && <ArrowRight size={17}/>}</button>
        </form>

      </section>
    </AuthLayout>
  );
}
