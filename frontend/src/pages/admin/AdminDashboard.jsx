import { useState, useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Activity, BarChart3, Building2, CalendarDays, Clock3, Megaphone, Send, ShieldCheck, Star, Stethoscope, UserPlus, Users, UserX, ClipboardList } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import { FALLBACK_CLINIC } from '../../utils/clinicLocations';
import FormDisclosure from '../../components/FormDisclosure';
import AdminModuleHeader from '../../components/AdminModuleHeader';

const formatMonth = (value) => {
  const [year, month] = String(value || '').split('-').map(Number);
  if (!year || !month) return value;
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
};

const formatSlotDate = (value) => {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

function ReportBreakdown({ title, items, emptyLabel, Icon }) {
  const maximum = Math.max(...items.map((item) => Number(item.total) || 0), 1);
  return (
    <section className="card admin-report-card">
      <div className="admin-report-heading"><span><Icon size={17}/></span><div><h3>{title}</h3><p>Appointments grouped by {title.toLowerCase().replace('appointments by ', '')}.</p></div></div>
      {items.length ? (
        <div className="admin-report-bars">
          {items.map((item) => {
            const total = Number(item.total) || 0;
            return <div className="admin-report-bar-row" key={item._id || 'unspecified'}>
              <div><span>{item._id || 'Unspecified'}</span><strong>{total}</strong></div>
              <div className="admin-report-track"><span style={{ width: `${Math.max(4, total / maximum * 100)}%` }}/></div>
            </div>;
          })}
        </div>
      ) : <p className="admin-report-empty">{emptyLabel}</p>}
    </section>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState('');
  const [dashboardData, setDashboardData] = useState({ doctors: [], activity: [], clinicDate: '' });
  const [dashboardError, setDashboardError] = useState('');
  const [inquiries, setInquiries] = useState([]);
  const [inquiriesError, setInquiriesError] = useState('');
  const [inquiriesLoading, setInquiriesLoading] = useState(true);
  const [inquiriesHidden, setInquiriesHidden] = useState(() => localStorage.getItem('admin-contact-inquiries-hidden') === 'true');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyingInquiryId, setReplyingInquiryId] = useState('');
  const [promptedInquiry, setPromptedInquiry] = useState(null);
  const [clinicLocations, setClinicLocations] = useState([FALLBACK_CLINIC]);
  const [clinicLocationsError, setClinicLocationsError] = useState('');
  const [inquiriesSuccess, setInquiriesSuccess] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState('');
  const [announcementError, setAnnouncementError] = useState('');
  const [announcementSuccess, setAnnouncementSuccess] = useState('');
  const [publishingAnnouncement, setPublishingAnnouncement] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const requestedInquiryId = searchParams.get('inquiry');
  const notificationOpenedAt = location.state?.notificationOpenedAt;

  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      try {
        const { data } = await axiosInstance.get('/admin/stats');
        if (active) {
          setStats(data.stats);
          setStatsError('');
        }
      } catch (error) {
        if (active) setStatsError(error.response?.data?.message || 'Could not load clinic metrics.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadStats();
    const intervalId = window.setInterval(loadStats, 30000);
    return () => { active = false; window.clearInterval(intervalId); };
  }, []);
  useEffect(() => {
    let active = true;
    const loadDashboardData = async () => {
      try {
        const { data } = await axiosInstance.get('/admin/dashboard-activity');
        if (active) {
          setDashboardData({ doctors: data.doctors || [], activity: data.activity || [], clinicDate: data.clinicDate || '' });
          setDashboardError('');
        }
      } catch (error) {
        if (active) setDashboardError(error.response?.data?.message || 'Could not load clinic activity.');
      }
    };
    loadDashboardData();
    const intervalId = window.setInterval(loadDashboardData, 30000);
    return () => { active = false; window.clearInterval(intervalId); };
  }, []);
  useEffect(() => {
    let active = true;
    const loadInquiries = async () => {
      try {
        const { data } = await axiosInstance.get('/inquiries');
        if (!active) return;
        const inquiryList = data.inquiries || [];
        setInquiries(inquiryList);
        setInquiriesError('');
        const promptHandled = (inquiryId) => localStorage.getItem(`handled-inquiry-prompt:${inquiryId}`) === 'true';
        const requestedInquiry = inquiryList.find((item) => item._id === requestedInquiryId && !item.reply && !promptHandled(item._id));
        const newestUnansweredInquiry = inquiryList.find((item) => !item.reply && !promptHandled(item._id));
        const candidate = requestedInquiry || newestUnansweredInquiry;
        setPromptedInquiry((current) => {
          if (requestedInquiry) return requestedInquiry;
          if (current && inquiryList.some((item) => item._id === current._id && !item.reply)) return current;
          if (!candidate || (!requestedInquiry && sessionStorage.getItem(`dismissed-inquiry-prompt:${candidate._id}`))) return null;
          return candidate;
        });
      } catch (err) {
        if (active) setInquiriesError(err.response?.data?.message || 'Could not load contact inquiries.');
      } finally {
        if (active) setInquiriesLoading(false);
      }
    };
    loadInquiries();
    const intervalId = window.setInterval(loadInquiries, 30000);
    return () => { active = false; window.clearInterval(intervalId); };
  }, [requestedInquiryId, notificationOpenedAt]);
  useEffect(() => {
    let active = true;
    axiosInstance.get('/doctors/clinics')
      .then(({ data }) => {
        if (active) setClinicLocations(data.clinics?.length ? data.clinics : [FALLBACK_CLINIC]);
      })
      .catch((error) => {
        if (active) setClinicLocationsError(error.response?.data?.message || 'Could not load clinic locations.');
      });
    return () => { active = false; };
  }, []);

  const replyToInquiry = async (event, inquiry) => {
    event.preventDefault();
    const reply = replyDrafts[inquiry._id]?.trim() || '';
    if (!reply) return;
    setReplyingInquiryId(inquiry._id);
    setInquiriesError('');
    setInquiriesSuccess('');
    try {
      const { data } = await axiosInstance.patch(`/inquiries/${inquiry._id}/resolve`, { reply });
      const updatedInquiry = {
        ...data.inquiry,
        reply: data.inquiry.reply || reply,
        repliedAt: data.inquiry.repliedAt || new Date().toISOString(),
        status: 'Resolved',
      };
      setInquiries((items) => items.map((item) => item._id === inquiry._id ? updatedInquiry : item));
      setReplyDrafts((drafts) => ({ ...drafts, [inquiry._id]: '' }));
      localStorage.setItem(`handled-inquiry-prompt:${inquiry._id}`, 'true');
      setPromptedInquiry((current) => current?._id === inquiry._id ? null : current);
      setInquiriesSuccess(`Reply sent to ${inquiry.name}; inquiry marked resolved.`);
      if (requestedInquiryId === inquiry._id) setSearchParams({}, { replace: true });
    } catch (err) { setInquiriesError(err.response?.data?.message || 'Could not send the inquiry reply.'); }
    finally { setReplyingInquiryId(''); }
  };

  const skipInquiryPrompt = () => {
    if (!promptedInquiry) return;
    sessionStorage.setItem(`dismissed-inquiry-prompt:${promptedInquiry._id}`, 'true');
    setPromptedInquiry(null);
    if (requestedInquiryId) setSearchParams({}, { replace: true });
  };

  const toggleInquiryInbox = () => {
    const hidden = !inquiriesHidden;
    localStorage.setItem('admin-contact-inquiries-hidden', String(hidden));
    setInquiriesHidden(hidden);
  };

  const addClinicLocationToReply = (clinic) => {
    if (!promptedInquiry) return;
    const locationText = [clinic.name, clinic.location, clinic.address].filter(Boolean).join('\n');
    const currentReply = replyDrafts[promptedInquiry._id] || '';
    const nextReply = `${currentReply.trimEnd()}${currentReply.trim() ? '\n\n' : ''}${locationText}`;
    if (nextReply.length > 2000) {
      setInquiriesError('There is not enough room in the reply for this clinic address. Shorten your reply first.');
      return;
    }
    setInquiriesError('');
    setReplyDrafts((drafts) => ({ ...drafts, [promptedInquiry._id]: nextReply }));
  };

  const publishAnnouncement = async (event) => {
    event.preventDefault();
    setPublishingAnnouncement(true);
    setAnnouncementError('');
    setAnnouncementSuccess('');
    try {
      await axiosInstance.post('/announcements', { message: announcementMessage });
      setAnnouncementMessage('');
      setAnnouncementSuccess('Announcement published to the student dashboard.');
    } catch (error) {
      setAnnouncementError(error.response?.data?.message || 'Could not publish the announcement.');
    } finally {
      setPublishingAnnouncement(false);
    }
  };

  if (loading) return <p style={{ color: 'var(--text-muted)' }}>Loading clinic metrics...</p>;

  return (
    <div>
      {promptedInquiry && (
        <aside className="admin-inquiry-prompt" aria-label="New contact inquiry">
          <div className="admin-inquiry-prompt-heading">
            <div><strong>New contact inquiry</strong><span>{promptedInquiry.name} · {promptedInquiry.role}</span></div>
            <button type="button" className="admin-inquiry-prompt-skip" onClick={skipInquiryPrompt}>Skip for now</button>
          </div>
          <p className="admin-inquiry-prompt-message">{promptedInquiry.message}</p>
          {promptedInquiry.clinic ? (
            <div className="admin-inquiry-selected-clinic">
              <div><small>Inquiry for</small><strong>{promptedInquiry.clinic.name}</strong><span>{[promptedInquiry.clinic.location, promptedInquiry.clinic.address].filter(Boolean).join(' · ') || 'Location not provided'}</span></div>
              <button type="button" className="admin-inquiry-prompt-add-location" disabled={Boolean(replyingInquiryId)} onClick={() => addClinicLocationToReply(promptedInquiry.clinic)}>Add to reply</button>
            </div>
          ) : (
            <div className="admin-inquiry-prompt-locations">
              <strong>Clinic not specified · Add a location</strong>
              {clinicLocationsError ? <p className="dashboard-inline-error" role="alert">{clinicLocationsError}</p> : clinicLocations.map((clinic) => (
                <div className="admin-inquiry-prompt-clinic" key={clinic._id || clinic.name}>
                  <div><strong>{clinic.name}</strong><span>{[clinic.location, clinic.address].filter(Boolean).join(' · ') || 'Location not provided'}</span></div>
                  <button type="button" className="admin-inquiry-prompt-add-location" disabled={Boolean(replyingInquiryId)} onClick={() => addClinicLocationToReply(clinic)}>Add to reply</button>
                </div>
              ))}
            </div>
          )}
          <FormDisclosure label="Reply to this inquiry">
          <form onSubmit={(event) => replyToInquiry(event, promptedInquiry)}>
            <label htmlFor="admin-inquiry-prompt-reply">Reply now if you’re available</label>
            <textarea id="admin-inquiry-prompt-reply" required maxLength={2000} rows={3} disabled={Boolean(replyingInquiryId)} value={replyDrafts[promptedInquiry._id] || ''} onChange={(event) => setReplyDrafts((drafts) => ({ ...drafts, [promptedInquiry._id]: event.target.value }))} placeholder="Write a response to the sender."/>
            {inquiriesError && <p className="dashboard-inline-error" role="alert">{inquiriesError}</p>}
            <button type="submit" className="btn btn-primary" disabled={Boolean(replyingInquiryId) || !replyDrafts[promptedInquiry._id]?.trim()}>
              {replyingInquiryId === promptedInquiry._id ? 'Sending…' : <><Send size={15}/>Send Reply &amp; Resolve</>}
            </button>
          </form>
          </FormDisclosure>
        </aside>
      )}
      <AdminModuleHeader Icon={Activity} eyebrow="CLINIC AT A GLANCE" title="Admin Clinic Overview" description="Monitor student registrations, active doctors, and campus-wide appointment flow." actions={
        <>
          <Link to="/admin/doctors" className="btn btn-primary">
            <UserPlus size={18} /> Manage Doctors
          </Link>
          <Link to="/admin/appointments" className="btn btn-outline">
            <ClipboardList size={18} /> All Appointments
          </Link>
          <Link to="/admin/security" className="btn btn-outline"><ShieldCheck size={18}/> Security & Activity</Link>
        </>
      }/>

      {statsError && <p className="dashboard-inline-error" role="alert">{statsError}</p>}
      {stats && (
        <>
          <div className="stats-grid admin-overview-stats">
            <div className="card admin-stat-card students">
              <span className="admin-stat-icon students"><Users size={20}/></span>
              <div><p>Registered Students</p><strong>{stats.totalStudents}</strong><small>Student accounts</small></div>
            </div>
            <div className="card admin-stat-card doctors">
              <span className="admin-stat-icon doctors"><Stethoscope size={20}/></span>
              <div><p>Active Doctors</p><strong>{stats.activeDoctors}<em> / {stats.totalDoctors}</em></strong><small>{stats.activeDoctors ? 'Currently available' : 'No active clinicians'}</small></div>
            </div>
            <div className="card admin-stat-card appointments">
              <span className="admin-stat-icon appointments"><CalendarDays size={20}/></span>
              <div><p>Total Appointments</p><strong>{stats.totalAppointments}</strong><small>Selected period</small></div>
            </div>
            <div className="card admin-stat-card no-shows">
              <span className="admin-stat-icon no-shows"><UserX size={20}/></span>
              <div><p>No-shows</p><strong>{stats.noShowAppointments}</strong><small>{stats.totalAppointments ? `${((stats.noShowAppointments / stats.totalAppointments) * 100).toFixed(1)}% of visits` : '0% of visits'}</small></div>
            </div>
            <div className="card admin-stat-card rating">
              <span className="admin-stat-icon rating"><Star size={20}/></span>
              <div><p>Student Visit Rating</p><strong>{stats.feedbackSummary?.average ? `${stats.feedbackSummary.average.toFixed(1)} / 5` : '—'}</strong><small>{stats.feedbackSummary?.total || 0} reviews</small></div>
            </div>
          </div>
          <div className="admin-dashboard-module-grid">
            <section className="card admin-dashboard-module admin-workload-card" aria-labelledby="admin-workload-title">
              <div className="dashboard-module-heading"><div><h2 id="admin-workload-title"><Activity size={18}/> Doctor Workload &amp; Room Status</h2><p>Active clinicians and currently open bookings.</p></div><Link to="/admin/doctors" className="admin-module-link">Manage doctors</Link></div>
              {dashboardError ? <p className="dashboard-inline-error" role="alert">{dashboardError}</p> : dashboardData.doctors.length ? (
                <div className="admin-table-scroll"><table className="admin-workload-table">
                  <thead><tr><th>Doctor</th><th>Specialty / Room</th><th>Active bookings</th></tr></thead>
                  <tbody>{dashboardData.doctors.map((doctor) => (
                    <tr key={doctor._id}>
                      <td><strong>{doctor.user?.name || 'Clinic doctor'}</strong></td>
                      <td>{doctor.specialization || 'General'} · {doctor.roomNumber || 'Room not set'}{doctor.clinic?.name ? ` · ${doctor.clinic.name}` : ''}</td>
                      <td><span className="admin-booking-count">{doctor.activeBookingCount}</span></td>
                    </tr>
                  ))}</tbody>
                </table></div>
              ) : <p className="dashboard-muted">No active doctors found.</p>}
            </section>

            <section className="card admin-dashboard-module admin-activity-card" aria-labelledby="admin-activity-title">
              <div className="dashboard-module-heading"><div><h2 id="admin-activity-title"><Clock3 size={18}/> Today’s Live Clinic Activity</h2><p>Latest bookings and status updates · {dashboardData.clinicDate || 'Today'}</p></div><span className="admin-live-indicator">Live</span></div>
              {dashboardError ? <p className="dashboard-inline-error" role="alert">{dashboardError}</p> : dashboardData.activity.length ? (
                <div className="admin-activity-list">{dashboardData.activity.map((appointment) => (
                  <article key={appointment._id} className="admin-activity-item">
                    <span className={`admin-activity-dot ${appointment.status.toLowerCase()}`} aria-hidden="true"/>
                    <div><strong>{appointment.student?.name || 'Student'} · {appointment.doctor?.user?.name || 'Doctor'}</strong><p>{appointment.timeSlot} · {appointment.status}</p></div>
                    <time dateTime={appointment.updatedAt || appointment.createdAt}>{new Date(appointment.updatedAt || appointment.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                  </article>
                ))}</div>
              ) : <p className="dashboard-muted">No clinic bookings for today yet.</p>}
            </section>

            <section className="card admin-dashboard-module admin-inquiries-card" aria-labelledby="contact-inquiries-title">
              <div className="dashboard-module-heading">
                <div><h2 id="contact-inquiries-title">Contact Inquiries Inbox</h2><p>Messages submitted from the public Contact page.</p></div>
                <div className="admin-inquiry-header-actions">
                  <span className="badge badge-pending">{inquiries.filter((item) => item.status === 'Open').length} open</span>
                  <button type="button" className={`admin-inquiry-switch ${inquiriesHidden ? '' : 'is-on'}`} role="switch" aria-checked={!inquiriesHidden} aria-label="Contact inquiries inbox visibility" title="Toggle contact inquiries inbox" onClick={toggleInquiryInbox}>
                    <span/>
                  </button>
                </div>
              </div>
              {!inquiriesHidden && (
                <div className="admin-inquiry-content">
                  {inquiriesError && <p className="dashboard-inline-error" role="alert">{inquiriesError}</p>}
                  {inquiriesSuccess && <p className="dashboard-success" role="status">{inquiriesSuccess}</p>}
                  {inquiriesLoading ? <p className="dashboard-muted">Loading inquiries…</p> : !inquiries.length ? <p className="dashboard-muted">No inquiries received yet.</p> : (
                    <div className="admin-inquiry-list">{inquiries.map((inquiry) => (
                      <article key={inquiry._id} className="admin-inquiry-item">
                        <div className="admin-inquiry-copy">
                          <div><strong>{inquiry.name}</strong><span>{inquiry.role} · {new Date(inquiry.createdAt).toLocaleDateString()}</span></div>
                          <a href={`mailto:${encodeURIComponent(inquiry.email)}?subject=${encodeURIComponent('Re: Campus Clinic inquiry')}`}>{inquiry.email}</a>
                          <div className="admin-inquiry-clinic">
                            <strong>{inquiry.clinic?.name || 'Clinic not specified'}</strong>
                            {inquiry.clinic && <span>{[inquiry.clinic.location, inquiry.clinic.address].filter(Boolean).join(' · ')}</span>}
                          </div>
                          <p>{inquiry.message}</p>
                          {inquiry.reply ? <><p><strong>Clinic reply · {inquiry.repliedAt ? new Date(inquiry.repliedAt).toLocaleDateString() : ''}</strong></p><p>{inquiry.reply}</p></> : inquiry.status === 'Resolved' ? <p className="admin-inquiry-unreplied">Resolved without a reply on record.</p> : null}
                        </div>
                        {!inquiry.reply && (
                          <FormDisclosure label="Reply to this inquiry"><form className="admin-inquiry-reply" onSubmit={(event) => replyToInquiry(event, inquiry)}>
                            <label htmlFor={`inquiry-reply-${inquiry._id}`}>Reply to this inquiry</label>
                            <textarea id={`inquiry-reply-${inquiry._id}`} required maxLength={2000} rows={3} disabled={Boolean(replyingInquiryId)} value={replyDrafts[inquiry._id] || ''} onChange={(event) => setReplyDrafts((drafts) => ({ ...drafts, [inquiry._id]: event.target.value }))} placeholder="Write a response to the sender."/>
                            <button type="submit" className="btn btn-primary" disabled={Boolean(replyingInquiryId) || !replyDrafts[inquiry._id]?.trim()}>
                              {replyingInquiryId === inquiry._id ? 'Sending…' : <><Send size={15}/>{inquiry.status === 'Open' ? 'Send Reply & Resolve' : 'Send Reply'}</>}
                            </button>
                          </form></FormDisclosure>
                        )}
                        {inquiry.reply && <span className="badge badge-approved">Resolved</span>}
                      </article>
                    ))}</div>
                  )}
                </div>
              )}
            </section>

            <section className="card admin-dashboard-module admin-announcement-card" aria-labelledby="admin-announcement-title">
              <div className="dashboard-module-heading"><div><h2 id="admin-announcement-title"><Megaphone size={18}/> Clinic Announcement Manager</h2><p>Publish a live notice to the student dashboard.</p></div></div>
              <FormDisclosure label="Create announcement">
              <form className="admin-announcement-form" onSubmit={publishAnnouncement}>
                <label htmlFor="admin-announcement-message">Announcement message</label>
                <textarea id="admin-announcement-message" required maxLength={1000} rows={3} value={announcementMessage} onChange={(event) => setAnnouncementMessage(event.target.value)} placeholder="Share clinic hours, closures, or important updates."/>
                <div className="admin-announcement-form-footer"><small>{announcementMessage.length}/1000 characters</small><button type="submit" className="btn btn-primary" disabled={publishingAnnouncement || !announcementMessage.trim()}><Send size={15}/>{publishingAnnouncement ? 'Publishing…' : 'Publish New Notice'}</button></div>
                {announcementError && <p className="dashboard-inline-error" role="alert">{announcementError}</p>}
                {announcementSuccess && <p className="dashboard-success" role="status">{announcementSuccess}</p>}
              </form>
              </FormDisclosure>
            </section>
          </div>
          <section className="admin-analytics-section" aria-labelledby="admin-analytics-title">
            <div className="admin-analytics-title">
              <div><span>CLINIC REPORTS</span><h2 id="admin-analytics-title">Appointment analytics</h2><p>Volume, clinic demand, and appointment outcomes.</p></div>
              <span className="admin-report-live"><i/> Refreshes every 30 seconds</span>
            </div>
            <div className="admin-analytics-grid">
              <section className="card admin-report-card admin-monthly-report">
                <div className="admin-report-heading"><span><BarChart3 size={17}/></span><div><h3>Appointments by month</h3><p>Monthly appointment volume.</p></div></div>
                {stats.monthlyAppointments?.length ? (
                  <div className="admin-report-bars">
                    {stats.monthlyAppointments.map((month) => {
                      const maximum = Math.max(...stats.monthlyAppointments.map((item) => Number(item.total) || 0), 1);
                      const total = Number(month.total) || 0;
                      return <div className="admin-report-bar-row" key={month._id}>
                        <div><span>{formatMonth(month._id)}</span><strong>{total}</strong></div>
                        <div className="admin-report-track"><span style={{ width: `${Math.max(4, total / maximum * 100)}%` }}/></div>
                      </div>;
                    })}
                  </div>
                ) : <p className="admin-report-empty">No appointment data yet.</p>}
              </section>

              <section className="card admin-report-card admin-status-report">
                <div className="admin-report-heading"><span><Activity size={17}/></span><div><h3>Appointment status</h3><p>Current totals by outcome.</p></div></div>
                <div className="admin-status-list">
                  {[
                    { label: 'Pending approval', value: stats.pendingAppointments, className: 'pending' },
                    { label: 'Approved / scheduled', value: stats.approvedAppointments, className: 'approved' },
                    { label: 'Completed', value: stats.completedAppointments, className: 'completed' },
                    { label: 'Cancelled', value: stats.cancelledAppointments, className: 'cancelled' },
                    { label: 'No-show', value: stats.noShowAppointments, className: 'noshow' },
                  ].map((item) => <div className="admin-status-row" key={item.className}>
                    <span className={`admin-status-dot ${item.className}`}/><span>{item.label}</span><strong>{item.value || 0}</strong>
                  </div>)}
                </div>
              </section>

              <section className="card admin-report-card admin-busiest-report">
                <div className="admin-report-heading"><span><Clock3 size={17}/></span><div><h3>Busiest dates &amp; slots</h3><p>Highest-demand appointment times.</p></div></div>
                {stats.busiestSlots?.length ? <div className="admin-busiest-list">{stats.busiestSlots.map((slot) => (
                  <div className="admin-busiest-row" key={`${slot._id.date}-${slot._id.slot}`}>
                    <div><strong>{formatSlotDate(slot._id.date)}</strong><span>{slot._id.slot}</span></div>
                    <span className="admin-busiest-count">{slot.total}<small>{slot.total === 1 ? ' visit' : ' visits'}</small></span>
                  </div>
                ))}</div> : <p className="admin-report-empty">No appointment data yet.</p>}
              </section>

              <ReportBreakdown title="Appointments by specialty" items={stats.bySpecialty || []} emptyLabel="No specialty data yet." Icon={Stethoscope}/>
              <ReportBreakdown title="Appointments by department" items={stats.byDepartment || []} emptyLabel="No department data yet." Icon={Building2}/>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
