import { useNotify } from '../layout/NoticeContext';
import { useLeads } from '../leads/LeadsContext';
import { isClient, type LeadPatch } from '../leads/workflow';
import type { Lead } from '../types/lead';

/** Saves one of the post steps that move a paid lead to Customers, and says when it gets there. */
export function useMarkDone(lead: Lead) {
  const { updateLead } = useLeads();
  const notify = useNotify();
  return (patch: LeadPatch, message: string) => {
    const arrives = !isClient(lead) && isClient({ ...lead, ...patch } as Lead);
    notify(arrives ? `${message} Now in Customers.` : message, updateLead(lead, patch));
  };
}
