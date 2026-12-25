import { CheckboxField } from '../components/CheckboxField';
import { useNotify } from '../layout/NoticeContext';
import { useLeads } from '../leads/LeadsContext';
import { isClient, type LeadPatch } from '../leads/workflow';
import type { Lead } from '../types/lead';

/** Saves one of the two steps that move a completed lead to Clients, and says when it gets there. */
function useMarkDone(lead: Lead) {
  const { updateLead } = useLeads();
  const notify = useNotify();
  return (patch: LeadPatch, message: string) => {
    const arrives = !isClient(lead) && isClient({ ...lead, ...patch } as Lead);
    notify(arrives ? `${message} Now in Clients.` : message, updateLead(lead, patch));
  };
}

export function SharedCheckbox({ lead }: { lead: Lead }) {
  const mark = useMarkDone(lead);
  return (
    <CheckboxField
      label="Shared"
      aria-label={`Shared with ${lead.customerName}`}
      checked={lead.clientPostShared}
      onChange={(event) => {
        const shared = event.target.checked;
        mark(
          { clientPostShared: shared },
          `Post ${shared ? 'marked as shared' : 'marked as not shared'} with ${lead.customerName}.`,
        );
      }}
    />
  );
}

export function UploadedCheckbox({ lead }: { lead: Lead }) {
  const mark = useMarkDone(lead);
  if (lead.postStatus === "Don't Post") return <span className="muted">Not needed</span>;
  return (
    <CheckboxField
      label="Uploaded"
      aria-label={`Uploaded for ${lead.customerName}`}
      checked={lead.postUploaded}
      onChange={(event) => {
        const uploaded = event.target.checked;
        mark(
          { postUploaded: uploaded },
          `${lead.customerName}: post marked as ${uploaded ? 'uploaded' : 'not uploaded'}.`,
        );
      }}
    />
  );
}
