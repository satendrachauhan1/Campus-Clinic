import './ContentSkeleton.css';

export default function ContentSkeleton({ type = 'card', count = 3, label = 'Loading content' }) {
  return <div className={`content-skeleton-grid content-skeleton-${type}`} role="status" aria-label={label} aria-busy="true">
    {Array.from({ length: count }, (_, index) => <article className="content-skeleton-card" key={index}>
      <span className="skeleton-block skeleton-image"/>
      <div className="skeleton-copy"><span className="skeleton-block skeleton-title"/><span className="skeleton-block"/><span className="skeleton-block skeleton-line-short"/><span className="skeleton-block skeleton-action"/></div>
    </article>)}
  </div>;
}
