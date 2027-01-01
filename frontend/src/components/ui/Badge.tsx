import type { ReactNode } from 'react';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: 'draft' | 'published' }) {
  return (
    <Badge tone={status === 'published' ? 'success' : 'warning'}>
      <span className="badge__dot" />
      {status === 'published' ? 'Published' : 'Draft'}
    </Badge>
  );
}
