import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Info, Pill, Search, ShieldCheck, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import axiosInstance from '../api/axiosInstance';
import '../pages/Pharmacy.css';

const PAGE_SIZE = 60;
const CATEGORIES = ['All medicines', 'Heart & cardiology', 'Dental & oral', 'Fever & pain', 'Cough & breathing', 'Digestive health', 'Infections', 'Skin & allergy', 'Other'];
const REPRESENTATIVE_PHOTOS = [
  {
    src: '/images/pharmacy/medicine-pills-freestocks.jpg',
    title: 'Medications',
    creator: 'freestocks.org',
    sourceUrl: 'https://www.flickr.com/photos/135396164@N05/28531160554',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/'
  },
  {
    src: '/images/pharmacy/medicine-blister-packs-homedust.jpg',
    title: 'White Pink and Yellow Blister Packs',
    creator: 'Homedust.com',
    sourceUrl: 'http://homedust.com/',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/'
  }
];

function getCategory(medicine) {
  const text = `${medicine.section} ${medicine.sections} ${medicine.name} ${medicine.indications}`.toLowerCase();
  if (/cardio|heart|hypertension|vascular|antithrombotic/.test(text)) return 'Heart & cardiology';
  if (/dental|oral|mouth|tooth/.test(text)) return 'Dental & oral';
  if (/pain|fever|analges|antipyret|migraine/.test(text)) return 'Fever & pain';
  if (/respiratory|cough|asthma|pulmonary|bronch|airway/.test(text)) return 'Cough & breathing';
  if (/gastro|digest|diarrh|nausea|vomit|hepato|liver/.test(text)) return 'Digestive health';
  if (/anti.?infect|antibiotic|antiviral|antifungal|antimalarial|vaccine|infection/.test(text)) return 'Infections';
  if (/skin|dermat|allerg|urticaria/.test(text)) return 'Skin & allergy';
  return 'Other';
}

function getMedicinePhoto(medicine) {
  if (medicine.imageUrl) return { src: medicine.imageUrl, alt: `${medicine.name} product`, representative: false };
  const key = String(medicine._id || medicine.name || '');
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) hash = ((hash << 5) - hash + key.charCodeAt(index)) | 0;
  const photo = REPRESENTATIVE_PHOTOS[(hash >>> 0) % REPRESENTATIVE_PHOTOS.length];
  return { ...photo, alt: `Representative medicine photo; not specific to ${medicine.name} or its brand`, representative: true };
}

function MedicinePhoto({ medicine, className = '' }) {
  const [unavailable, setUnavailable] = useState(false);
  const photo = getMedicinePhoto(medicine);
  if (!unavailable) return <div className={`medicine-photo-frame ${className}`}><img className="medicine-photo-image" src={photo.src} alt={photo.alt} loading="lazy" onError={() => setUnavailable(true)}/>{photo.representative && <span className="medicine-photo-badge">Representative photo</span>}</div>;
  return <div className={`${className} medicine-photo-placeholder`} role="img" aria-label={`No product photo available for ${medicine.name}`}><Pill size={22}/><span>Product photo unavailable</span></div>;
}

function MedicineCard({ medicine }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const category = getCategory(medicine);
  const photo = getMedicinePhoto(medicine);

  useEffect(() => {
    if (!detailsOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setDetailsOpen(false);
    };
    closeRef.current?.focus();
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [detailsOpen]);
  const closeDetails = () => setDetailsOpen(false);

  return <>
    <article className="home-medicine-card">
      <div className="home-medicine-art"><MedicinePhoto medicine={medicine} className="home-medicine-photo"/></div>
      <div className="home-medicine-copy">
        <span className="home-medicine-category">{medicine.section || category}</span>
        <h3>{medicine.name}</h3>
        <button ref={triggerRef} type="button" className="home-medicine-info-button" aria-haspopup="dialog" onClick={() => setDetailsOpen(true)}>View details <ArrowRight size={14}/></button>
      </div>
    </article>
    {detailsOpen && createPortal(<div className="pharmacy-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDetails(); }}>
      <section className="pharmacy-details-dialog" role="dialog" aria-modal="true" aria-labelledby={`home-medicine-title-${medicine._id}`} aria-describedby={`home-medicine-summary-${medicine._id}`}>
        <header className="pharmacy-dialog-hero">
          <div className="pharmacy-dialog-visual"><MedicinePhoto medicine={medicine} className="pharmacy-dialog-photo"/></div>
          <div className="pharmacy-dialog-heading">
            <span className="pharmacy-shop-category">{medicine.section || category}</span>
            <h2 id={`home-medicine-title-${medicine._id}`}>{medicine.name}</h2>
            <p id={`home-medicine-summary-${medicine._id}`}>WHO Essential Medicines reference · generic medicine</p>
            {photo.representative && <p className="pharmacy-dialog-image-credit">Representative only—not this medicine or brand. Photo: <a href={photo.sourceUrl} target="_blank" rel="noreferrer">{photo.title} by {photo.creator}</a> · <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a></p>}
            <span className="pharmacy-dialog-source"><ShieldCheck size={14}/> Reference information</span>
          </div>
          <button ref={closeRef} type="button" className="pharmacy-dialog-close" aria-label="Close medicine details" onClick={closeDetails}><X size={19}/></button>
        </header>
        <div className="pharmacy-dialog-content">
          <div className="pharmacy-dialog-section-heading"><span>MEDICINE PROFILE</span><h3>Reference details</h3></div>
          <div className="pharmacy-dialog-facts">
            <section className="pharmacy-dialog-fact"><span>Listed indications</span><p>{medicine.indications || 'The reference does not list indications for this entry.'}</p></section>
            <section className="pharmacy-dialog-fact"><span>Forms and specifications</span><p>{medicine.dosageForms || 'The reference does not list dosage forms for this entry.'}</p></section>
            {medicine.atcCodes && <section className="pharmacy-dialog-fact"><span>ATC classification</span><p>{medicine.atcCodes}</p></section>}
            <section className="pharmacy-dialog-fact"><span>Price information</span><p>Retail price is not listed. Prices vary by brand, pack, seller, and location.</p></section>
          </div>
          <aside className="pharmacy-dialog-caution"><ShieldCheck size={18}/><p>This is general reference information, not a diagnosis, prescription, or personal treatment recommendation. Ask a doctor or pharmacist whether a medicine is suitable for you.</p></aside>
        </div>
        <footer className="pharmacy-dialog-footer"><span>WHO eEML reference · No personal dosing advice</span><button type="button" onClick={closeDetails}>Done</button></footer>
      </section>
    </div>, document.body)}
  </>;
}

export default function PharmacyStore({ fullPage = false }) {
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('All medicines');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const loadCatalog = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosInstance.get('/pharmacy/catalog', { headers: { 'Cache-Control': 'no-cache' } });
      setMedicines(Array.isArray(data.medicines) ? data.medicines : []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The medicine list could not be loaded. Check that the clinic server and MongoDB are running, then try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadCatalog(); }, []);
  const matchingMedicines = useMemo(() => medicines.filter((medicine) => {
    const matchesCategory = category === 'All medicines' || getCategory(medicine) === category;
    const searchable = `${medicine.name} ${medicine.section} ${medicine.sections} ${medicine.indications} ${medicine.dosageForms} ${medicine.atcCodes}`.toLowerCase();
    return matchesCategory && searchable.includes(query.trim().toLowerCase());
  }), [medicines, category, query]);
  const pageCount = Math.max(1, Math.ceil(matchingMedicines.length / PAGE_SIZE));
  const pageItems = matchingMedicines.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const homePreview = useMemo(() => {
    const preferred = ['paracetamol', 'oral rehydration', 'ibuprofen', 'amoxicillin'];
    const selected = preferred.map((term) => medicines.find((medicine) => medicine.name.toLowerCase().includes(term))).filter(Boolean);
    return [...new Map([...selected, ...medicines].map((medicine) => [medicine._id, medicine])).values()].slice(0, 6);
  }, [medicines]);
  const shownMedicines = fullPage ? pageItems : homePreview;
  const setFilter = (next) => { setCategory(next); setPage(1); };
  const setSearch = (next) => { setQuery(next); setPage(1); };

  return <section id={fullPage ? 'pharmacy-catalog' : 'pharmacy-store'} className={`home-section pharmacy-store home-medicine-library${fullPage ? ' full-pharmacy-catalog' : ' home-pharmacy-preview'}`} aria-labelledby={fullPage ? 'pharmacy-catalog-title' : 'pharmacy-title'}>
    <div className="pharmacy-heading"><div className="section-heading pharmacy-title-block"><span className="pharmacy-eyebrow"><Pill size={15}/> CAMPUS PHARMACY REFERENCE</span><h2 id={fullPage ? 'pharmacy-catalog-title' : 'pharmacy-title'}>{fullPage ? 'Browse essential medicines' : 'A few medicines to get you started'}</h2><p>{fullPage ? 'Search the full generic reference by medicine, listed indication, specialty, or formulation.' : 'Explore a small preview here, then open Pharmacy for the complete medicine catalogue.'}</p></div>{fullPage && <label className="pharmacy-search"><Search size={17}/><input type="search" value={query} onChange={(event) => setSearch(event.target.value)} placeholder="Search medicines, uses, or forms" aria-label="Search medicines, uses, or forms"/></label>}</div>
    <div className="home-medicine-toolbar"><span><ShieldCheck size={16}/> {medicines.length ? `${medicines.length} medicines in the clinic database` : 'Medicine catalogue'}</span><span>Photos are representative; exact product photos and prices are not in the WHO list.</span></div>
    {fullPage && <div className="pharmacy-category-list home-medicine-categories" role="group" aria-label="Filter medicines by health area">{CATEGORIES.map((item) => <button type="button" key={item} className={`pharmacy-category${category === item ? ' active' : ''}`} aria-pressed={category === item} onClick={() => setFilter(item)}>{item}</button>)}</div>}
    {loading ? <div className="home-medicine-state" role="status"><span className="pharmacy-loader"/>Loading medicines from the clinic database…</div> : error ? <div className="home-medicine-state error" role="alert"><Info size={20}/><p>{error}</p>{fullPage && <button type="button" className="btn btn-primary" onClick={loadCatalog}>Try again</button>}</div> : (fullPage ? matchingMedicines.length : homePreview.length) ? <>
      {fullPage && <p className="home-medicine-results" role="status">Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, matchingMedicines.length)} of {matchingMedicines.length} matching medicines</p>}
      <div className="home-medicine-grid">{shownMedicines.map((medicine) => <MedicineCard medicine={medicine} key={medicine._id}/>)}</div>
      {fullPage && pageCount > 1 && <nav className="home-medicine-pagination" aria-label="Medicine pages"><button type="button" className="btn btn-outline" disabled={page === 1} onClick={() => setPage((current) => current - 1)}><ArrowLeft size={15}/> Previous</button><span>Page {page} of {pageCount}</span><button type="button" className="btn btn-outline" disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}>Next <ArrowRight size={15}/></button></nav>}
    </> : <div className="home-medicine-state"><Pill size={22}/><p>No medicines match your search or category.</p></div>}
    {!fullPage && <div className="home-medicine-browse-all"><Link to="/pharmacy" className="btn btn-primary">Open pharmacy <ArrowRight size={16}/></Link></div>}
    <aside className="pharmacy-safety-note"><ShieldCheck size={19}/><p><strong>Reference only:</strong> WHO-listed indications and dosage forms describe entries on the essential-medicines list. They are not a diagnosis, prescription, or advice to self-medicate. Prices vary by medicine brand, pack, seller, and location; ask a pharmacist for current prices and a clinician for treatment guidance.</p></aside>
    <p className="home-medicine-attribution">Data: <a href="https://list.essentialmeds.org/">WHO electronic Essential Medicines List (eEML), 2020</a>, adapted under CC BY 3.0 IGO. WHO is not responsible for this adaptation and does not endorse it. Representative medicine photos—not specific to a listed medicine or brand: “Medications” by freestocks.org (<a href="https://www.flickr.com/photos/135396164@N05/28531160554" target="_blank" rel="noreferrer">source</a>, <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0 1.0</a>); “White Pink and Yellow Blister Packs” by Homedust (<a href="http://homedust.com/" target="_blank" rel="noreferrer">required credit</a>; <a href="https://www.flickr.com/photos/159630537@N08/41871838005" target="_blank" rel="noreferrer">license record</a>; <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">CC BY 2.0</a>).</p>
  </section>;
}
