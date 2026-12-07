import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Mail, UserRound, GraduationCap, Phone, Droplets } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import AuthLayout from './AuthLayout';

export default function Register() {
  const [formData, setFormData] = useState({ name: '', studentId: '', department: '', phone: '', bloodGroup: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleChange = (event) => setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await axiosInstance.post('/auth/register', formData);
      navigate(`/login?portal=student&registered=1${data.approvalPending ? '&pending=1' : ''}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please review your details and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout className="auth-register-page">
      <section className="auth-card-content auth-register-card" aria-labelledby="register-title">
        <span className="auth-form-eyebrow"><GraduationCap size={15} /> STUDENT ACCOUNT</span>
        <h2 id="register-title">Create your account</h2>
        <p className="auth-form-intro">Set up your student profile to book campus clinic visits.</p>
        {error && <div role="alert" className="auth-feedback is-error">{error}</div>}
        <form className="auth-form auth-register-form" onSubmit={handleSubmit}>
          <label className="auth-field auth-field-wide"><span>Full name</span><span className="auth-control"><UserRound size={17}/><input name="name" type="text" required autoComplete="name" value={formData.name} onChange={handleChange} placeholder="Your full name" /></span></label>
          <label className="auth-field"><span>Student ID / USN</span><span className="auth-control"><GraduationCap size={17}/><input name="studentId" type="text" required autoComplete="off" value={formData.studentId} onChange={handleChange} placeholder="Your student ID" /></span></label>
          <label className="auth-field"><span>Department</span><span className="auth-control"><input name="department" type="text" required value={formData.department} onChange={handleChange} placeholder="e.g. CSE" /></span></label>
          <label className="auth-field"><span>Campus email</span><span className="auth-control"><Mail size={17}/><input name="email" type="email" required autoComplete="email" value={formData.email} onChange={handleChange} placeholder="you@campus.edu" /></span></label>
          <label className="auth-field"><span>Phone <small>Optional</small></span><span className="auth-control"><Phone size={17}/><input name="phone" type="tel" autoComplete="tel" value={formData.phone} onChange={handleChange} placeholder="Phone number" /></span></label>
          <label className="auth-field"><span>Blood group <small>Optional</small></span><span className="auth-control"><Droplets size={17}/><select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange}><option value="">Select group</option>{['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((group) => <option key={group} value={group}>{group}</option>)}</select></span></label>
          <label className="auth-field auth-field-wide"><span>Password</span><span className="auth-control"><LockKeyhole size={17}/><input name="password" type="password" required minLength={8} autoComplete="new-password" value={formData.password} onChange={handleChange} placeholder="At least 8 characters" /></span></label>
          <p className="auth-form-hint auth-field-wide">Your information is used to set up your student clinic account.</p>
          <button type="submit" className="auth-submit auth-field-wide" disabled={submitting}>{submitting ? 'Creating account…' : 'Create student account'} {!submitting && <ArrowRight size={17}/>}</button>
        </form>
        <p className="auth-switch-copy">Already registered? <Link to="/login?portal=student">Sign in</Link></p>
      </section>
    </AuthLayout>
  );
}
