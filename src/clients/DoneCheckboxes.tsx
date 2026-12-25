import { CheckboxField } from '../components/CheckboxField';
import { Icon } from '../components/Icon';
import { useNotify } from '../layout/NoticeContext';
import { useLeads } from '../leads/LeadsContext';
import { isClient, type LeadPatch } from '../leads/workflow';
import { POST_STATUSES, type Lead } from '../types/lead';

/** Saves one of the post steps that move a paid lead to Clients, and says when it gets there. */
function useMarkDone(lead: Lead) {
  const { updateLead } = useLeads();
  const notify = useNotify();
  return (patch: LeadPatch, message: string) => {
    const arrives = !isClient(lead) && isClient({ ...lead, ...patch } as Lead);
    notify(arrives ? `${message} Now in Clients.` : message, updateLead(lead, patch));
  };
}

/** What the client said about a social media post. This is the first thing to ask after full payment. */
export function PostChoice({ lead }: { lead: Lead }) {
  const mark = useMarkDone(lead);
  return (
    <div className="select select-inline">
      <select
        aria-label={`Post choice for ${lead.customerName}`}
        value={lead.postStatus ?? ''}
        onChange={(event) => {
          const postStatus = POST_STATUSES.find((item) => item === event.target.value) ?? null;
          mark(
            postStatus === "Don't Post"
              ? {
                  postStatus,
                  igFbPostDate: null,
                  ytPostDate: null,
                  mainPageDate: null,
                  postUploaded: false,
                  clientPostShared: false,
                }
              : { postStatus },
            `${lead.customerName}: ${postStatus ?? 'to be asked again'}.`,
          );
        }}
      >
        <option value="">Ask the client</option>
        {POST_STATUSES.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <Icon name="chevron" size={16} />
    </div>
  );
}

/** Shown instead of a checkbox when there is nothing to tick. */
function notYet({ postStatus }: Lead) {
  if (postStatus === null) return <span className="muted">Ask first</span>;
  return postStatus === "Don't Post" ? <span className="muted">Not needed</span> : null;
}

export function SharedCheckbox({ lead }: { lead: Lead }) {
  const mark = useMarkDone(lead);
  const instead = notYet(lead);
  if (instead) return instead;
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
  const instead = notYet(lead);
  if (instead) return instead;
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
