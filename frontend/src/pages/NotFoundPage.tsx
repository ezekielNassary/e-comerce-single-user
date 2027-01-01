import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="page">
      <div className="notfound">
        <span className="notfound__icon"><Compass size={30} /></span>
        <span className="notfound__code">404</span>
        <h2>Page not found</h2>
        <p>The page you are looking for does not exist in the admin dashboard.</p>
        <Link to="/dashboard" className="btn btn--primary">
          <ArrowLeft size={16} /> Back to dashboard
        </Link>
      </div>
    </div>
  );
}
