import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useSignedInUser } from '../auth/AuthContext';
import type { Lead } from '../types/lead';
import { filterByBranch } from '../utils/leads';
import { useLeads } from './LeadsContext';

export function LeadNotFound({ leadId }: { leadId: string | undefined }) {
  return (
    <div className="page-title">
      <h1>Lead not found</h1>
      <p>
        There is no lead {leadId}. <Link to="/leads">Back to all leads</Link>
      </p>
    </div>
  );
}

/** Finds the lead named in the address, among those the signed-in user may see. */
export function LeadRoute({ children }: { children: (lead: Lead) => ReactNode }) {
  const { leadId } = useParams();
  const { leads } = useLeads();
  const { branch } = useSignedInUser();
  const lead = filterByBranch(leads, branch).find((item) => item.leadId === leadId);
  return lead ? children(lead) : <LeadNotFound leadId={leadId} />;
}

/** The page that a LeadLink was opened from. */
export function useBackPath(fallback: string): string {
  const { state }: { state: unknown } = useLocation();
  return state && typeof state === 'object' && 'from' in state && typeof state.from === 'string'
    ? state.from
    : fallback;
}
