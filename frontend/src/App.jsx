import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import DashboardLayout from './layouts/DashboardLayout';
import ScrollToTop from './components/ScrollToTop';
import ThemeSwitch from './components/ThemeSwitch';
import SupportBubble from './components/SupportBubble';
import InstallAppPrompt from './components/InstallAppPrompt';
import ProtectedRoute from './routes/ProtectedRoute';
import useScrollMotion from './hooks/useScrollMotion';

// Public Pages
import Home from './pages/Home';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import Register from './pages/auth/Register';
import AdminSetup from './pages/auth/AdminSetup';
import ModulePage from './pages/ModulePage';
import About from './pages/About';
import Contact from './pages/Contact';
import Pharmacy from './pages/Pharmacy';
import Doctors from './pages/Doctors';
import AccountSettings from './pages/AccountSettings';
import NotFound from './pages/NotFound';

// Student Pages
import StudentDashboard from './pages/student/StudentDashboard';
import BookAppointment from './pages/student/BookAppointment';
import History from './pages/student/History';
import Profile from './pages/student/Profile';

// Doctor Pages
import DoctorDashboard from './pages/doctor/DoctorDashboard';
import DoctorAppointments from './pages/doctor/DoctorAppointments';
import AvailabilitySettings from './pages/doctor/AvailabilitySettings';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import ManageDoctors from './pages/admin/ManageDoctors';
import ManageAppointments from './pages/admin/ManageAppointments';
import AdminSecurity from './pages/admin/AdminSecurity';
import ManageAnnouncements from './pages/admin/ManageAnnouncements';
import ClinicOperations from './pages/admin/ClinicOperations';

function GlobalChrome() {
  const { pathname } = useLocation();
  const isAuthPage = ['/login', '/register', '/forgot-password', '/setup-admin'].includes(pathname)
    || pathname.startsWith('/reset-password/');
  const hasThemeInHeader = ['/', '/doctors', '/pharmacy', '/about', '/contact'].includes(pathname)
    || pathname.startsWith('/modules/')
    || ['/student', '/doctor', '/admin'].some((prefix) => pathname.startsWith(prefix));
  if (isAuthPage) return null;
  return <>
    {!hasThemeInHeader && <div className="global-theme-switch"><ThemeSwitch /></div>}
    <SupportBubble />
    <InstallAppPrompt />
  </>;
}

function GlobalScrollMotion() {
  const rootRef = useRef(null);
  const { pathname } = useLocation();
  const isPortal = ['/student', '/doctor', '/admin'].some((prefix) => pathname.startsWith(prefix));
  useEffect(() => {
    document.documentElement.classList.toggle('portal-static-scroll-text', isPortal);
    return () => document.documentElement.classList.remove('portal-static-scroll-text');
  }, [isPortal]);
  useScrollMotion(rootRef, { enabled: !isPortal, animateWords: !isPortal });
  return (
    <div ref={rootRef} className={`scroll-motion-root global-scroll-motion${isPortal ? ' portal-motion-disabled' : ''}`}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/register" element={<Register />} />
        <Route path="/setup-admin" element={<AdminSetup />} />
        <Route path="/modules/:module" element={<ModulePage />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/pharmacy" element={<Pharmacy />} />
        <Route path="/doctors" element={<Doctors />} />
        <Route path="*" element={<NotFound />} />
        <Route element={<ProtectedRoute allowedRoles={['student']} />}>
          <Route path="/student" element={<DashboardLayout role="student" />}>
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="book" element={<BookAppointment />} />
            <Route path="history" element={<History />} />
            <Route path="profile" element={<Profile />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['doctor']} />}>
          <Route path="/doctor" element={<DashboardLayout role="doctor" />}>
            <Route path="dashboard" element={<DoctorDashboard />} />
            <Route path="appointments" element={<DoctorAppointments />} />
            <Route path="availability" element={<AvailabilitySettings />} />
            <Route path="profile" element={<AccountSettings role="doctor" />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin" element={<DashboardLayout role="admin" />}>
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="doctors" element={<ManageDoctors />} />
            <Route path="announcements" element={<ManageAnnouncements />} />
            <Route path="operations" element={<ClinicOperations />} />
            <Route path="appointments" element={<ManageAppointments />} />
            <Route path="security" element={<AdminSecurity />} />
            <Route path="profile" element={<AccountSettings role="admin" />} />
          </Route>
        </Route>
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <GlobalChrome />
      <GlobalScrollMotion />
    </BrowserRouter>
  );
}
