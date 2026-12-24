import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import type { Lead } from '../types/lead';

interface LeadLinkProps {
  lead: Lead;
  /** Opens the form with the lead already set to Completed. */
  complete?: boolean;
  /** The form section to jump to. */
  section?: string;
  className?: string;
  label?: string;
  children: ReactNode;
}

/** Opens a lead's form. Saving or cancelling there comes back to this page. */
export function LeadLink({ lead, complete, section, className, label, children }: LeadLinkProps) {
  const { pathname, search } = useLocation();
  return (
    <Link
      to={{
        pathname: `/leads/${lead.leadId}`,
        search: complete ? '?complete=1' : '',
      }}
      state={{ from: pathname + search, section }}
      className={className}
      aria-label={label}
    >
      {children}
    </Link>
  );
}

export function CustomerCell({ lead }: { lead: Lead }) {
  return (
    <div>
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
          href={`https://wa.me/${digits(lead.whatsapp)}`}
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
      {lead.interest && <StatusBadge status={lead.interest} />}
    </div>
  );
}

export function serviceText(lead: Lead): string {
  return lead.set ? `${lead.service}, ${lead.set}` : lead.service;
}
