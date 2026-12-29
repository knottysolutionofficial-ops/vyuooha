import type { ReactNode } from 'react';

/** Fields that are seldom needed, closed until someone opens them. */
export function MoreFields({ label, open, children }: { label: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="more-fields" open={open}>
      <summary>{label}</summary>
      <div className="form-grid">{children}</div>
    </details>
  );
}
