import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="not-found-page" role="main">
      <section className="card not-found-card">
        <span className="not-found-code">404</span>
        <h1>Page not found</h1>
        <p>The page you requested does not exist or may have moved.</p>
        <Link className="btn btn-primary" to="/">
          <Home size={18} />
          Return home
        </Link>
      </section>
    </main>
  );
}
