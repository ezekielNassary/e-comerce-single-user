import type { ReactNode } from 'react';
import { ArrowRight, Construction } from 'lucide-react';

interface ModulePlaceholderProps {
  icon?: ReactNode;
  title: string;
  description: string;
  planned?: string[];
}

/** Placeholder panel for modules whose schema/CRUD will be specified in a later step. */
export function ModulePlaceholder({ icon, title, description, planned = [] }: ModulePlaceholderProps) {
  return (
    <div className="placeholder-card">
      <span className="placeholder-card__icon">{icon ?? <Construction size={26} />}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {planned.length > 0 ? (
        <ul className="placeholder-list">
          {planned.map((item) => (
            <li key={item}><ArrowRight size={14} /> {item}</li>
          ))}
        </ul>
      ) : null}
      <span className="placeholder-card__tag">Structure stage — module to be built next</span>
    </div>
  );
}
