import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Activity,
  LayoutDashboard,
  CalendarPlus,
  History,
  User,
  Clock,
  Stethoscope,
  ClipboardList,
  ShieldCheck,
  LogOut,
  Bell,
  Megaphone,
  Package,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './DashboardLayout.css';
import axiosInstance from '../api/axiosInstance';
import ThemeSwitch from '../components/ThemeSwitch';

const MENU_BY_ROLE = {
  student: [
    { label: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
    { label: 'Book Appointment', path: '/student/book', icon: CalendarPlus },
    { label: 'My Appointments', path: '/student/history', icon: History },
    { label: 'Profile Settings', path: '/student/profile', icon: User },
  ],
  doctor: [
    { label: 'Doctor Dashboard', path: '/doctor/dashboard', icon: LayoutDashboard },
    { label: 'Appointments', path: '/doctor/appointments', icon: ClipboardList },
    { label: 'Manage Availability', path: '/doctor/availability', icon: Clock },
    { label: 'Profile Settings', path: '/doctor/profile', icon: User },
  ],
  admin: [
    { label: 'Admin Overview', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Manage Doctors', path: '/admin/doctors', icon: Stethoscope },
    { label: 'Announcements', path: '/admin/announcements', icon: Megaphone },
    { label: 'Clinic Operations', path: '/admin/operations', icon: Package },
    { label: 'All Appointments', path: '/admin/appointments', icon: ClipboardList },
    { label: 'Security & Activity', path: '/admin/security', icon: ShieldCheck },
    { label: 'Profile Settings', path: '/admin/profile', icon: User },
  ],
};

function getMobileDockItems(role, navItems) {
  const profileItem = navItems.find((item) => item.path.endsWith('/profile'));
  const moduleItems = navItems.filter((item) => item !== profileItem);

  if (role === 'student') {
    return [
      { ...moduleItems[0], label: 'Home' },
      ...moduleItems.slice(1),
      { label: 'Doctors', path: '/student/book#doctors', icon: Stethoscope },
      profileItem,
    ].filter(Boolean);
  }

  if (role === 'doctor') {
    return [
      navItems.find((item) => item.path === '/doctor/dashboard'),
      navItems.find((item) => item.path === '/doctor/availability'),
      { label: 'Queue', path: '/doctor/dashboard#queue', icon: ClipboardList },
      { label: 'Appointments', path: '/doctor/appointments#search', icon: Search },
      profileItem,
    ].filter(Boolean);
  }

  return [...moduleItems, profileItem].filter(Boolean);
}

function isMobileDockItemActive(path, location) {
  const [pathname, anchor] = path.split('#');
  if (pathname !== location.pathname) return false;
  if (!anchor) return !location.hash;
  return location.hash === `#${anchor}` || (anchor === 'search' && !location.hash);
}

export default function DashboardLayout({ role = 'student' }) {
  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const navItems = MENU_BY_ROLE[role] || [];
  const mobileDockItems = getMobileDockItems(role, navItems);
  const profileItem = navItems.find((item) => item.path.endsWith('/profile'));
  const currentPage = [...navItems].reverse().find((item) => location.pathname.startsWith(item.path))?.label || `${role} portal`;
  const unreadNotificationCount = notifications.filter((item) => !item.readAt).length;

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => { try { const { data } = await axiosInstance.get('/auth/notifications'); if (active) setNotifications(data.notifications || []); } catch { /* Keep the dashboard usable if notification loading fails. */ } };
    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const markRead = async (notification) => { try { await axiosInstance.put(`/auth/notifications/${notification._id}/read`); setNotifications((items) => items.map((item) => item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item)); } catch { /* Ignore read-state failures */ } };
  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className={`dashboard-wrapper portal-${role}`} data-portal={role}>
      <aside className="sidebar">
        <Link to="/" className="sidebar-brand">
          <Activity size={24} color="#0d9488" />
          <span>Campus Clinic</span>
        </Link>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                replace={role === 'admin'}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            onClick={handleLogout}
            className="btn btn-outline"
            style={{ width: '100%', justifyContent: 'flex-start', color: '#dc2626' }}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-identity">
            <span className="topbar-context">{currentPage}</span>
            <div className="topbar-user-name"><span className="topbar-avatar">{(user?.name || 'C').trim().charAt(0).toUpperCase()}</span><strong>{user?.name || 'Campus Healthcare Portal'}</strong></div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
            <ThemeSwitch className="topbar-theme-switch" />
            <button type="button" className="notification-trigger" aria-label={`Notifications, ${unreadNotificationCount} unread`} onClick={() => setNotificationsOpen(!notificationsOpen)}>
              <Bell size={19} />{unreadNotificationCount > 0 && <span className="notification-count">{unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}</span>}
            </button>
            <span className="role-pill">{role}</span>
            {notificationsOpen && (
              <section className="notification-popover">
                <h3>Notifications</h3>
                {notifications.length ? notifications.slice(0, 8).map((item) => (
                  <button type="button" className={`notification-item ${item.readAt ? '' : 'unread'}`} key={item._id} onClick={async () => { await markRead(item); setNotificationsOpen(false); if (item.link) navigate(item.link, { state: { notificationOpenedAt: Date.now() } }); }}>
                    <strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString()}</small>
                  </button>
                )) : <p>No notifications yet.</p>}
              </section>
            )}
          </div>
        </header>

        <main className="page-content" key={location.pathname}>
          <Outlet />
        </main>
      </div>

      <nav className="mobile-bottom-dock" aria-label="Portal navigation">
        {mobileDockItems.filter((item) => item !== profileItem).map((item) => {
          const Icon = item.icon;
          const active = isMobileDockItemActive(item.path, location);
          return (
            <Link
              key={item.path}
              to={item.path}
              replace={role === 'admin'}
              className={`mobile-dock-link ${active ? 'active' : ''}`}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              title={item.label}
            >
              <Icon size={20} aria-hidden="true" />
            </Link>
          );
        })}
        {profileItem && (() => {
          const Icon = profileItem.icon;
          const active = location.pathname === profileItem.path;
          const initials = (user?.name || 'C').trim().charAt(0).toUpperCase();
          return (
            <Link
              to={profileItem.path}
              replace={role === 'admin'}
              className={`mobile-dock-profile ${active ? 'active' : ''}`}
              aria-label={`${profileItem.label}${unreadNotificationCount ? `, ${unreadNotificationCount} unread notifications` : ''}`}
              aria-current={active ? 'page' : undefined}
              title={profileItem.label}
            >
              <span>{user?.name ? initials : <Icon size={19} aria-hidden="true" />}</span>
              {unreadNotificationCount > 0 && <i className="mobile-dock-notification-dot" aria-hidden="true" />}
            </Link>
          );
        })()}
      </nav>
    </div>
  );
}
