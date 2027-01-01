import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export default function StorefrontNotFound() {
  return (
    <div className="container sf-page">
      <div className="sf-empty-card">
        <span className="sf-empty-card__icon"><Compass size={28} /></span>
        <h2>Page not found</h2>
        <p>The page you are looking for does not exist in the store.</p>
        <Link to="/" className="btn btn--primary btn--lg"><ArrowLeft size={16} /> Back to the store</Link>
      </div>
    </div>
  );
}
