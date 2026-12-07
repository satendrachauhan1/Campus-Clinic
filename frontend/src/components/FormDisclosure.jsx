import './FormDisclosure.css';

export default function FormDisclosure({ label, children, className = '', defaultOpen = false }) {
  return (
    <details className={`form-disclosure ${className}`} open={defaultOpen}>
      <summary>{label}</summary>
      <div className="form-disclosure-content">{children}</div>
    </details>
  );
}
