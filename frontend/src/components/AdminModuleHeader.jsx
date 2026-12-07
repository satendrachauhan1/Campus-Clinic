import './AdminModuleHeader.css';

export default function AdminModuleHeader({ Icon, eyebrow = 'ADMIN WORKSPACE', title, description, actions, metrics = [] }) {
  return (
    <header className="admin-module-hero">
      <div className="admin-module-hero-main">
        <span className="admin-module-icon">{Icon && <Icon size={23} strokeWidth={1.9}/>}</span>
        <div className="admin-module-copy">
          <span className="admin-module-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {actions && <div className="admin-module-actions">{actions}</div>}
      </div>
      {metrics.length > 0 && <div className="admin-module-metrics" aria-label={`${title} summary`}>
        {metrics.map(({ label, value, detail, Icon: MetricIcon }, index) => <div className="admin-module-metric" key={label} style={{ '--metric-delay': `${index * 55}ms` }}>
          {MetricIcon && <span className="admin-module-metric-icon"><MetricIcon size={16}/></span>}
          <span className="admin-module-metric-copy"><strong>{value}</strong><small>{label}</small>{detail && <em>{detail}</em>}</span>
        </div>)}
      </div>}
    </header>
  );
}
