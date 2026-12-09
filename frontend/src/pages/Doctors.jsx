import { useEffect, useMemo, useState } from 'react';
import { Activity, Search, SlidersHorizontal, Stethoscope, UsersRound } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import PublicDoctorCard from '../components/PublicDoctorCard';
import PublicHeader from '../components/PublicHeader';
import './Home.css';

export default function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [clinicFilter, setClinicFilter] = useState('all');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const loadDoctors = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosInstance.get('/doctors', { params: { refresh: Date.now() }, headers: { 'Cache-Control': 'no-cache' } });
      setDoctors(Array.isArray(data.doctors) ? data.doctors : []);
    } catch (err) {
      setDoctors([]);
      setError(err.response?.data?.message || 'Could not connect to the clinic server. Start the backend and confirm MongoDB is connected, then try again.');
    } finally { setLoading(false); }
  };

  useEffect(() => { loadDoctors(); }, []);

  const clinics = useMemo(() => [...new Map(doctors.filter((doctor) => doctor.clinic?._id).map((doctor) => [doctor.clinic._id, doctor.clinic])).values()], [doctors]);
  const visibleDoctors = useMemo(() => doctors.filter((doctor) => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || `${doctor.user?.name || ''} ${doctor.specialization || ''} ${doctor.qualification || ''}`.toLowerCase().includes(term);
    const matchesClinic = clinicFilter === 'all' || doctor.clinic?._id === clinicFilter;
    return matchesSearch && matchesClinic;
  }), [doctors, search, clinicFilter]);

  return (
    <main className="home-wrapper doctors-page">
      <PublicHeader />

      <section className="doctors-hero">
        <div className="doctors-hero-content">
          <span className="doctors-eyebrow"><Stethoscope size={16}/> OUR MEDICAL TEAM</span>
          <h1>Expert Care, Right on Campus</h1>
          <p>Connect with qualified, dedicated healthcare professionals available for student and staff consultations.</p>
          <div className="doctors-count"><UsersRound size={17}/>{doctors.length} active {doctors.length === 1 ? 'clinician' : 'clinicians'}</div>
        </div>
        <div className="doctors-hero-art" aria-hidden="true"><div className="doctors-hero-orbit orbit-one"/><div className="doctors-hero-orbit orbit-two"/><div className="doctors-hero-icon"><Activity size={66}/></div></div>
      </section>

      <section className="doctors-directory">
        <div className="doctors-directory-heading"><div><h2>Available clinicians</h2><p>Choose a clinician to see their availability.</p></div><button type="button" className="doctors-filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}><SlidersHorizontal size={17}/>{filtersOpen ? 'Hide filters' : 'Search clinicians'}</button></div>

        <div className={`doctors-filters ${filtersOpen ? 'doctors-filters-open' : ''}`}><label className="doctors-search"><Search size={18}/><input aria-label="Search doctors" type="search" placeholder="Search name, specialty, or qualification" value={search} onChange={(event) => setSearch(event.target.value)}/></label><label className="doctors-clinic-filter"><span>Clinic</span><select aria-label="Filter doctors by clinic" value={clinicFilter} onChange={(event) => setClinicFilter(event.target.value)}><option value="all">All clinic locations</option>{clinics.map((clinic) => <option key={clinic._id} value={clinic._id}>{clinic.name}</option>)}</select></label></div>

        {loading ? <div className="doctors-loading" role="status"><span className="doctors-loader"/>Loading clinic staff…</div> : error ? <div className="doctors-state-card" role="alert"><div className="doctors-state-icon"><Stethoscope size={25}/></div><h3>Clinicians could not be loaded</h3><p>{error}</p><button type="button" className="btn btn-primary" onClick={loadDoctors}>Try again</button></div> : visibleDoctors.length ? <><p className="doctors-results-count">Showing {visibleDoctors.length} of {doctors.length} clinicians</p><div className="doctors-card-grid">{visibleDoctors.map((doctor) => <PublicDoctorCard doctor={doctor} list key={doctor._id}/>)}</div></> : <div className="doctors-state-card"><div className="doctors-state-icon"><Search size={25}/></div><h3>{doctors.length ? 'No clinicians match your search' : 'No active clinicians yet'}</h3><p>{doctors.length ? 'Try a different name or choose another clinic.' : 'Active clinicians added by the clinic administrator will appear here.'}</p>{doctors.length > 0 && <button type="button" className="btn btn-outline" onClick={() => { setSearch(''); setClinicFilter('all'); }}>Clear filters</button>}</div>}
      </section>
      <footer className="home-footer">Campus Clinic · Care for your campus community</footer>
    </main>
  );
}
