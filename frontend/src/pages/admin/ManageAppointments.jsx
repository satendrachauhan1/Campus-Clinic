import { useState, useEffect } from 'react';
import axiosInstance from '../../api/axiosInstance';
import { getStaffDisplayName } from '../../utils/staffTitle';
import { CalendarDays, CheckCircle2, ClipboardList } from 'lucide-react';
import AdminModuleHeader from '../../components/AdminModuleHeader';

export default function ManageAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fetchAppointments = async () => {
    try {
      const { data } = await axiosInstance.get('/admin/appointments', { params: { from: dateFilter || undefined, to: dateTo || undefined } });
      setAppointments(data.appointments);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [dateFilter, dateTo]);

  const filtered = appointments.filter((apt) => {
    const matchesStatus = statusFilter === 'All' || apt.status === statusFilter;
    const query = searchTerm.toLowerCase();
    const matchesQuery =
      apt.student?.name?.toLowerCase().includes(query) ||
      apt.walkInPatient?.name?.toLowerCase().includes(query) ||
      apt.student?.studentId?.toLowerCase().includes(query) ||
      apt.student?.department?.toLowerCase().includes(query) ||
      apt.doctor?.user?.name?.toLowerCase().includes(query) ||
      apt.doctor?.specialization?.toLowerCase().includes(query);
    const matchesDate = (!dateFilter || apt.appointmentDate >= dateFilter) && (!dateTo || apt.appointmentDate <= dateTo);
    return matchesStatus && matchesQuery && matchesDate;
  });

  const exportCsv = () => {
    const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = [['Student','Student ID','Department','Doctor','Specialty','Clinic','Date','Time','Type','Duration','Status','Triage'], ...filtered.map((apt) => [apt.student?.name || apt.walkInPatient?.name, apt.student?.studentId, apt.student?.department, apt.doctor?.user?.name, apt.doctor?.specialization, apt.doctor?.clinic?.name || 'Main clinic', apt.appointmentDate, apt.timeSlot, apt.appointmentType, apt.durationMinutes, apt.status, apt.triagePriority])];
    const blob = new Blob([rows.map((row) => row.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'clinic-appointments.csv'; link.click(); URL.revokeObjectURL(url);
  };

  if (loading) return <p style={{ color: 'var(--text-muted)' }}>Loading clinic appointments...</p>;

  return (
    <div>
      <AdminModuleHeader Icon={ClipboardList} eyebrow="APPOINTMENT REGISTER" title="All Clinic Appointments" description="Search and review student bookings. Doctors manage appointment decisions and outcomes." metrics={[
        { label: 'Loaded records', value: appointments.length, Icon: CalendarDays },
        { label: 'Pending review', value: appointments.filter((item) => item.status === 'Pending').length, Icon: ClipboardList },
        { label: 'Completed visits', value: appointments.filter((item) => item.status === 'Completed').length, Icon: CheckCircle2 },
      ]}/>

      <div className="card" style={{ marginBottom: '1.25rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
        <input
          type="text"
          placeholder="Search by student name, USN, or doctor..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ flex: 1, minWidth: '240px', padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border)' }}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border)' }}
        >
          {['All', 'Pending', 'Approved', 'Completed', 'Cancelled', 'NoShow'].map((s) => (
            <option key={s} value={s}>Status: {s}</option>
          ))}
        </select>
        <input type="date" aria-label="Filter appointments by date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border)' }}/>
        <input type="date" aria-label="Filter appointments through date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border)' }}/>
        <button type="button" className="btn btn-outline" onClick={exportCsv}>Export CSV</button>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No matching appointments found.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '0.75rem' }}>Student</th>
                <th style={{ padding: '0.75rem' }}>Doctor</th>
                <th style={{ padding: '0.75rem' }}>Date & Slot</th>
                <th style={{ padding: '0.75rem' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((apt) => (
                <tr key={apt._id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.75rem' }}>
                    <div style={{ fontWeight: 600 }}>{apt.student?.name || apt.walkInPatient?.name || 'Walk-in patient'}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{apt.student?.studentId || (apt.isWalkIn ? 'Walk-in' : '')}</div>
                  </td>
                  <td style={{ padding: '0.75rem' }}>
                    <div>{getStaffDisplayName(apt.doctor)}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{apt.doctor?.specialization}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{apt.doctor?.clinic?.name || 'Main clinic'}</div>
                  </td>
                  <td style={{ padding: '0.75rem' }}>
                    <div>{apt.appointmentDate}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{apt.timeSlot} · {apt.appointmentType} · {apt.durationMinutes} min</div>
                  </td>
                  <td style={{ padding: '0.75rem' }}>
                    <span className={`badge badge-${apt.status.toLowerCase()}`}>{apt.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
