import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import type { Lead } from '../types/lead';
import { whatsappLink } from '../utils/whatsapp';

interface LeadLinkProps {
  lead: Lead;
  /** The form is the usual page. */
  page?: 'form' | 'view' | 'bill';
  /** Opens the form with the booking set to Completed, to take the full payment. */
  complete?: boolean;
  /** The form section to jump to. */
  section?: string;
  /** Where leaving that page goes. Left out, it is this page. */
  from?: string;
  className?: string;
  label?: string;
  /** Shown when the mouse rests on it */
  title?: string;
  children: ReactNode;
}

/** Opens a lead's form, details or bill. Leaving that page comes back to this one. */
export function LeadLink({
  lead,
  page = 'form',
  complete,
  section,
  from,
  className,
  label,
  title,
  children,
}: LeadLinkProps) {
  const { pathname, search } = useLocation();
  return (
    <Link
      to={{
        pathname: page === 'form' ? `/leads/${lead.leadId}` : `/leads/${lead.leadId}/${page}`,
        search: complete ? '?complete=1' : '',
      }}
      state={{ from: from ?? pathname + search, section }}
      className={className}
      aria-label={label}
      title={title}
    >
      {children}
    </Link>
  );
}

export function CustomerCell({ lead }: { lead: Lead }) {
  return (
    <div className="customer-cell" data-initial={lead.customerName.trim().charAt(0).toUpperCase()}>
      <LeadLink lead={lead}>
        <strong>{lead.customerName}</strong>
      </LeadLink>
      <span className="cell-note">{lead.leadId}</span>
    </div>
  );
}

/** Tap the number to call, or open the WhatsApp chat. */
export function ContactCell({ lead }: { lead: Lead }) {
  const digits = (value: string) => `91${value.replace(/\s/g, '')}`;
  return (
    <div>
      <a href={`tel:+${digits(lead.mobile)}`}>{lead.mobile}</a>
      <span className="cell-note">
        <a
          href={whatsappLink(lead.whatsapp)}
          target="_blank"
          rel="noreferrer"
          aria-label={`WhatsApp ${lead.customerName}`}
        >
          WhatsApp
        </a>
      </span>
    </div>
  );
}

export function StatusCell({ lead }: { lead: Lead }) {
  return (
    <div className="badges">
      <StatusBadge status={lead.leadStatus} />
    </div>
  );
}

export { serviceText } from './serviceText';
