import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Lead } from '../types/lead';

/** Opens a new lead with this customer's details filled in. Saving or leaving it comes back here. */
export function BookAgainLink({
  lead,
  className,
  children,
}: {
  lead: Lead;
  className: string;
  children: ReactNode;
}) {
  const { pathname, search } = useLocation();
  return (
    <Link
      to={`/leads/new?client=${lead.leadId}`}
      state={{ from: pathname + search }}
      className={className}
      aria-label={`Book again for ${lead.customerName}`}
    >
      {children}
    </Link>
  );
}
