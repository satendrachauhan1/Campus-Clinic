import { useEffect, useRef, useState } from 'react';
import { Calendar, CheckCircle, ChevronDown, ClipboardCheck, Clock, Eye, EyeOff, Send, XCircle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import axiosInstance from '../../api/axiosInstance';
import FeedbackDialog from '../../components/FeedbackDialog';
import formatInstructionDateTime from '../../utils/formatInstructionDateTime';

const appointmentFilters = ['All', 'Pending', 'Approved', 'Completed', 'Cancelled', 'NoShow'];

export default function DoctorAppointments() {
  const [searchParams] = useSearchParams();
  const requestedFilter = searchParams.get('status');
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState(appointmentFilters.includes(requestedFilter) ? requestedFilter : 'All');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [notesMap, setNotesMap] = useState({});
  const [followUps, setFollowUps] = useState({});
  const [instructionTitles, setInstructionTitles] = useState({});
  const [showForm, setShowForm] = useState({});
  const [showSentHistory, setShowSentHistory] = useState({});
  const [sendingInstructions, setSendingInstructions] = useState({});
  const [sendSuccess, setSendSuccess] = useState({});
  const [expandedAppointments, setExpandedAppointments] = useState({});
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState({});
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState({ open: false, type: 'success', title: '', message: '' });
  const notesSaveQueue = useRef(Promise.resolve());
  const successTimers = useRef({});

  const fetchAppointments = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const { data } = await axiosInstance.get('/appointments/doctor');
      const loadedAppointments = data.appointments || [];
      setAppointments(loadedAppointments);
      setNotesMap(Object.fromEntries(loadedAppointments.map((appointment) => [appointment._id, appointment.doctorNotes || ''])));
      setFollowUps(Object.fromEntries(loadedAppointments.map((appointment) => [
        appointment._id,
        appointment.followUpDraft || (appointment.followUpInstructionHistory?.length ? '' : appointment.followUpNotes || ''),
      ])));
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load appointment records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  useEffect(() => () => {
    Object.values(successTimers.current).forEach((timer) => window.clearTimeout(timer));
  }, []);

  const handleStatusUpdate = async (id, status) => {
    if (updatingStatus[id]) return;
    setUpdatingStatus((current) => ({ ...current, [id]: status }));
    try {
      const update = {
        status,
        doctorNotes: notesMap[id] || '',
      };
      if (status === 'Completed') update.followUpDraft = followUps[id] || '';
      await axiosInstance.put(`/appointments/${id}/status`, update);
      setAppointments((current) => current.map((appointment) => appointment._id === id
        ? { ...appointment, status }
        : appointment));
    } catch (requestError) {
      setDialog({ open: true, type: 'error', title: 'Appointment update failed', message: requestError.response?.data?.message || 'Status update failed.' });
    } finally {
      setUpdatingStatus((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }
  };

  const handleNotesBlur = (id, event) => {
    if (event.relatedTarget?.closest?.('.doctor-appointment-status-actions, .doctor-instruction-form')) return;
    const appointment = appointments.find((item) => item._id === id);
    if (!appointment) return;

    const saveRequest = notesSaveQueue.current.catch(() => {}).then(() => axiosInstance.put(`/appointments/${id}/status`, {
      status: appointment.status,
      doctorNotes: notesMap[id] || '',
      followUpDraft: followUps[id] || '',
    }));
    notesSaveQueue.current = saveRequest;
    saveRequest.catch((requestError) => {
      setDialog({ open: true, type: 'error', title: 'Notes not saved', message: requestError.response?.data?.message || 'Could not save the appointment notes.' });
    });
  };

  const handleSendInstructions = async (appointment) => {
    const id = appointment._id;
    const title = (instructionTitles[id] || '').trim();
    const instructions = (followUps[id] || '').trim();
    if (!appointment.student || !title || !instructions) return;

    setSendingInstructions((current) => ({ ...current, [id]: true }));
    try {
      await notesSaveQueue.current.catch(() => {});
      await axiosInstance.put(`/appointments/${id}/status`, {
        status: 'Completed',
        doctorNotes: notesMap[id] || '',
        followUpTitle: title,
        followUpNotes: instructions,
        followUpDraft: '',
        sendFollowUpInstructions: true,
      });
      setFollowUps((current) => ({ ...current, [id]: '' }));
      setInstructionTitles((current) => ({ ...current, [id]: '' }));
      setShowForm((current) => ({ ...current, [id]: false }));
      setShowSentHistory((current) => ({ ...current, [id]: true }));
      setSendSuccess((current) => ({ ...current, [id]: true }));
      window.clearTimeout(successTimers.current[id]);
      successTimers.current[id] = window.setTimeout(() => {
        setSendSuccess((current) => ({ ...current, [id]: false }));
        delete successTimers.current[id];
      }, 4500);
      await fetchAppointments(false);
    } catch (requestError) {
      setDialog({ open: true, type: 'error', title: 'Could not send instructions', message: requestError.response?.data?.message || 'Follow-up instructions could not be sent.' });
    } finally {
      setSendingInstructions((current) => ({ ...current, [id]: false }));
    }
  };

  const filteredAppointments = appointments.filter((appointment) => {
    const matchesStatus = filter === 'All' || appointment.status === filter;
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch = !query || [appointment.student?.name, appointment.student?.studentId, appointment.student?.department, appointment.walkInPatient?.name]
      .some((value) => value?.toLowerCase().includes(query));
    return matchesStatus && matchesSearch && (!dateFilter || appointment.appointmentDate === dateFilter);
  }).sort((a, b) => (
    { Urgent: 0, Soon: 1, Routine: 2 }[a.triagePriority || 'Routine'] -
    { Urgent: 0, Soon: 1, Routine: 2 }[b.triagePriority || 'Routine'] ||
    a.appointmentDate.localeCompare(b.appointmentDate) ||
    a.timeSlot.localeCompare(b.timeSlot)
  ));

  if (loading) return <p style={{ color: 'var(--text-muted)' }}>Loading appointment records...</p>;

  return (
    <div className="doctor-appointment-page">
      <header className="doctor-appointment-page-header">
        <div><span className="doctor-appointment-page-eyebrow">CLINIC WORKSPACE</span><h1>Appointment records</h1><p>Review requests and manage visit status in one place.</p></div>
        <span className="doctor-appointment-page-count">{appointments.length} total</span>
      </header>

      {error && <p className="dashboard-inline-error" role="alert">{error}</p>}

      <section className="card doctor-appointment-filters" aria-label="Filter appointments">
        <div className="doctor-appointment-status-filters" role="group" aria-label="Filter by appointment status">
          {appointmentFilters.map((status) => (
            <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)} className={filter === status ? 'btn btn-primary' : 'btn btn-outline'}>
              {status === 'NoShow' ? 'No-show' : status}
            </button>
          ))}
        </div>
        <div id="search" className="doctor-appointment-search-row">
          <label><span>Search appointments</span><input type="search" placeholder="Student name, ID, or department" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)}/></label>
          <label><span>Appointment date</span><input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}/></label>
          <p>Showing {filteredAppointments.length} of {appointments.length}</p>
        </div>
      </section>

      {filteredAppointments.length === 0 ? (
        <section className="card doctor-appointment-empty">
          <h2>{appointments.length ? 'No matching appointments' : 'No appointment records yet'}</h2>
          <p>{appointments.length ? 'Try another status, search term, or date.' : 'New appointment requests will appear here.'}</p>
        </section>
      ) : (
        <div className="doctor-appointment-grid">
          {filteredAppointments.map((appointment) => (
            <article key={appointment._id} className="card doctor-appointment-card">
              <div className="doctor-appointment-topline">
                <div className="doctor-appointment-heading">
                  <h2>{appointment.student?.name || appointment.walkInPatient?.name || 'Student'}</h2>
                  <p>{appointment.isWalkIn ? 'Walk-in patient' : `${appointment.student?.studentId || 'No student ID'} · ${appointment.student?.department || 'Department not set'}`}</p>
                </div>
                <span className={`badge badge-${appointment.status.toLowerCase()}`}>
                  {appointment.status === 'Completed' && <CheckCircle size={14} aria-hidden="true" />}
                  {appointment.status === 'NoShow' ? 'No-show' : appointment.status}
                </span>
              </div>

              <div className="appointment-details-toggle-row">
                <span>{appointment.appointmentDate} <i/> {appointment.timeSlot} <i/> {appointment.appointmentType || 'Consultation'}</span>
                <button
                  type="button"
                  className={`appointment-details-toggle ${expandedAppointments[appointment._id] ? 'expanded' : ''}`}
                  aria-expanded={Boolean(expandedAppointments[appointment._id])}
                  aria-controls={`appointment-details-${appointment._id}`}
                  onClick={() => setExpandedAppointments((current) => ({ ...current, [appointment._id]: !current[appointment._id] }))}
                >
                  {expandedAppointments[appointment._id] ? <EyeOff size={16}/> : <Eye size={16}/>}
                  <span>{expandedAppointments[appointment._id] ? 'Hide details' : 'Show details'}</span>
                  <ChevronDown size={15} className="appointment-details-chevron" aria-hidden="true"/>
                </button>
              </div>

              <div id={`appointment-details-${appointment._id}`} className={`appointment-details-panel ${expandedAppointments[appointment._id] ? 'is-expanded' : ''}`} aria-hidden={!expandedAppointments[appointment._id]} inert={expandedAppointments[appointment._id] ? undefined : ''}>
                <div className="appointment-details-panel-inner">

              <div className="doctor-appointment-details">
                <div><span>Visit type</span><strong>{appointment.appointmentType || 'Consultation'} · {appointment.durationMinutes || 30} min</strong></div>
                <div><span>Appointment</span><strong>{appointment.appointmentDate}</strong></div>
                <div><span>Time</span><strong>{appointment.timeSlot}</strong></div>
                <div><span>Phone</span><strong>{appointment.student?.phone || appointment.walkInPatient?.phone || 'Not provided'}</strong></div>
                <div><span>Blood group</span><strong>{appointment.student?.bloodGroup || 'Not provided'}</strong></div>
                <div className="reason"><span>Reason for visit</span><strong>{appointment.reason || 'Not provided'}</strong></div>
                {appointment.resourceIds?.length > 0 && <div><span>Reserved equipment</span><strong>{appointment.resourceIds.map((resource) => resource.name || 'Clinic resource').join(', ')}</strong></div>}
              </div>

              {appointment.feedbackRating != null && (
                <section className="doctor-feedback" aria-label="Student feedback">
                  <div className="doctor-feedback-heading"><strong>Rated</strong><span aria-label={`${appointment.feedbackRating} out of 5 stars`}>{'★'.repeat(appointment.feedbackRating)}{'☆'.repeat(5 - appointment.feedbackRating)}</span></div>
                  {appointment.feedbackAnswers ? (
                    <dl className="doctor-feedback-answers">
                      <div><dt>Doctor listened</dt><dd>{appointment.feedbackAnswers.listened}</dd></div>
                      <div><dt>Next steps were</dt><dd>{appointment.feedbackAnswers.nextSteps}</dd></div>
                      <div><dt>Wait time</dt><dd>{appointment.feedbackAnswers.waitTime}</dd></div>
                      <div><dt>Respect</dt><dd>{appointment.feedbackAnswers.respect}</dd></div>
                    </dl>
                  ) : appointment.feedbackComment && <p>{appointment.feedbackComment}</p>}
                </section>
              )}

              {!['Cancelled', 'NoShow'].includes(appointment.status) && (
                <div className="doctor-appointment-actions">
                  {appointment.status === 'Completed' && (
                    <>
                      <input type="text" aria-label={`Clinical remarks for ${appointment.student?.name || appointment.walkInPatient?.name || 'patient'}`} placeholder="Add clinical remarks or prescription notes..." value={notesMap[appointment._id] || ''} onChange={(event) => setNotesMap((current) => ({ ...current, [appointment._id]: event.target.value }))} onBlur={(event) => handleNotesBlur(appointment._id, event)} className="doctor-appointment-note-input"/>
                      <p className="doctor-appointment-note-hint">{appointment.isWalkIn ? 'Notes save automatically when you leave a field.' : 'Clinical remarks save automatically.'}</p>
                    </>
                  )}

                  <div className="doctor-appointment-status-actions">
                    {appointment.status === 'Pending' && <button type="button" disabled={Boolean(updatingStatus[appointment._id])} onClick={() => handleStatusUpdate(appointment._id, 'Approved')} className="btn btn-primary"><CheckCircle size={16}/> {updatingStatus[appointment._id] === 'Approved' ? 'Approving…' : 'Approve'}</button>}
                    {appointment.status === 'Approved' && (
                      <>
                        <button type="button" disabled={Boolean(updatingStatus[appointment._id])} onClick={() => handleStatusUpdate(appointment._id, 'Completed')} className="btn doctor-complete-button"><ClipboardCheck size={16}/> {updatingStatus[appointment._id] === 'Completed' ? 'Saving…' : 'Mark Completed'}</button>
                        <button type="button" disabled={Boolean(updatingStatus[appointment._id])} onClick={() => handleStatusUpdate(appointment._id, 'NoShow')} className="btn btn-outline">{updatingStatus[appointment._id] === 'NoShow' ? 'Saving…' : 'Mark no-show'}</button>
                        <button type="button" disabled={Boolean(updatingStatus[appointment._id])} onClick={() => handleStatusUpdate(appointment._id, 'Cancelled')} className="btn btn-outline doctor-cancel-button"><XCircle size={16}/> {updatingStatus[appointment._id] === 'Cancelled' ? 'Cancelling…' : 'Cancel'}</button>
                      </>
                    )}
                    {appointment.status === 'Pending' && <button type="button" disabled={Boolean(updatingStatus[appointment._id])} onClick={() => handleStatusUpdate(appointment._id, 'Cancelled')} className="btn btn-outline doctor-cancel-button"><XCircle size={16}/> {updatingStatus[appointment._id] === 'Cancelled' ? 'Declining…' : 'Decline'}</button>}
                  </div>
                  {appointment.status === 'Completed' && !appointment.isWalkIn && (
                    <section className="doctor-instruction-module" aria-label="Invitation and instruction management">
                      {sendSuccess[appointment._id] && (
                        <div className="doctor-instruction-toast" role="status">
                          <CheckCircle size={17}/>
                          <span>Invitation sent successfully!</span>
                        </div>
                      )}

                      <div className="doctor-instruction-action-bar">
                        <button
                          type="button"
                          className="btn btn-primary"
                          aria-expanded={Boolean(showForm[appointment._id])}
                          onClick={() => setShowForm((current) => ({ ...current, [appointment._id]: !current[appointment._id] }))}
                        >
                          {showForm[appointment._id] ? 'Close Form' : '+ New Invitation / Instruction'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          aria-expanded={Boolean(showSentHistory[appointment._id])}
                          onClick={() => setShowSentHistory((current) => ({ ...current, [appointment._id]: !current[appointment._id] }))}
                        >
                          View Sent History ({appointment.followUpInstructionHistory?.length || 0})
                        </button>
                      </div>

                      {showForm[appointment._id] && (
                        <form
                          className="doctor-instruction-form"
                          onSubmit={(event) => { event.preventDefault(); handleSendInstructions(appointment); }}
                        >
                          <div className="doctor-instruction-form-heading">
                            <div>
                              <small>NEW INVITATION / INSTRUCTION</small>
                              <h3>Send follow-up to {appointment.student?.name || 'student'}</h3>
                            </div>
                          </div>
                          <label>
                            <span>Recipient / Title</span>
                            <input
                              type="text"
                              required
                              maxLength={120}
                              value={instructionTitles[appointment._id] || ''}
                              onChange={(event) => setInstructionTitles((current) => ({ ...current, [appointment._id]: event.target.value }))}
                              placeholder="Example: Review test results"
                            />
                          </label>
                          <label>
                            <span>Full instruction details</span>
                            <textarea
                              required
                              maxLength={2000}
                              rows={4}
                              value={followUps[appointment._id] || ''}
                              onChange={(event) => setFollowUps((current) => ({ ...current, [appointment._id]: event.target.value }))}
                              placeholder="Add follow-up instructions for the student..."
                            />
                          </label>
                          <button
                            type="submit"
                            className="btn btn-primary doctor-send-instructions-button"
                            disabled={
                              !(instructionTitles[appointment._id] || '').trim()
                              || !(followUps[appointment._id] || '').trim()
                              || Boolean(sendingInstructions[appointment._id])
                            }
                          >
                            <Send size={16}/>
                            {sendingInstructions[appointment._id] ? 'Sending…' : 'Send Invitation'}
                          </button>
                        </form>
                      )}

                      {showSentHistory[appointment._id] && (
                        <section className="doctor-follow-up-history" aria-label="Sent instruction history">
                          <div className="doctor-follow-up-history-heading">
                            <h3>Sent instruction history</h3>
                            <span>{appointment.followUpInstructionHistory?.length || 0} sent</span>
                          </div>
                          {appointment.followUpInstructionHistory?.length ? (
                            <div className="doctor-instruction-history-list">
                              {[...appointment.followUpInstructionHistory].reverse().map((instruction, index) => {
                                const sentAt = instruction.sentAt ? new Date(instruction.sentAt) : null;
                                const valid = sentAt && !Number.isNaN(sentAt.getTime());
                                return (
                                  <article key={instruction._id || `${appointment._id}-${index}`} className="doctor-instruction-history-card">
                                    <div className="doctor-instruction-history-top">
                                      <h4>{instruction.title || 'Follow-up instructions'}</h4>
                                      <span className="doctor-instruction-status">Sent</span>
                                    </div>
                                    <p>{instruction.message}</p>
                                    <div className="doctor-instruction-timestamp">
                                      <span><Calendar size={14}/> {valid ? formatInstructionDateTime(sentAt).split(', ')[0] : 'Date unavailable'}</span>
                                      <span><Clock size={14}/> {valid ? formatInstructionDateTime(sentAt).split(', ').slice(1).join(', ') : 'Time unavailable'}</span>
                                    </div>
                                  </article>
                                );
                              })}
                            </div>
                          ) : appointment.followUpNotes ? (
                            <p className="doctor-follow-up-legacy">Previously saved: {appointment.followUpNotes}</p>
                          ) : (
                            <div className="doctor-follow-up-empty">No instructions sent yet</div>
                          )}
                        </section>
                      )}
                    </section>
                  )}
                </div>
              )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <FeedbackDialog {...dialog} onClose={() => setDialog((current) => ({ ...current, open: false }))}/>
    </div>
  );
}
