import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFoundPage() {
  const location = useLocation();
  const inAdmin = location.pathname.startsWith('/admin');

  return (
    <div className={inAdmin ? 'page' : 'notfound-page'}>
      <div className="notfound">
        <span className="notfound__icon"><Compass size={30} /></span>
        <span className="notfound__code">404</span>
        <h2>Page not found</h2>
        <p>
          {inAdmin
            ? 'The page you are looking for does not exist in the admin dashboard.'
            : 'The page you are looking for does not exist.'}
        </p>
        <div className="notfound__actions">
          {inAdmin ? (
            <Link to="/admin/dashboard" className="btn btn--primary">
              <ArrowLeft size={16} /> Back to dashboard
            </Link>
          ) : null}
          <Link to="/" className={inAdmin ? 'btn btn--outline' : 'btn btn--primary'}>
            <ArrowLeft size={16} /> Back to store
          </Link>
        </div>
      </div>
    </div>
  );
}
