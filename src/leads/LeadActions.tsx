import { useState } from 'react';
import { Icon } from '../components/Icon';
import { AddSetDialog } from '../removals/AddSetDialog';
import { isRemoval, openSets, type RemovalLead } from '../removals/sittings';
import type { Lead } from '../types/lead';
import { LeadLink } from './LeadCells';
import { isBooked } from './workflow';

/** View, Edit and Bill at the end of a row. A booked removal also gets its next set. */
export function LeadActions({ lead }: { lead: Lead }) {
  const name = lead.customerName;
  return (
    <div className="row-actions">
      <LeadLink lead={lead} page="view" className="row-action" label={`View ${name}`} title="View">
        <Icon name="view" size={18} /> View
      </LeadLink>
      <LeadLink lead={lead} className="row-action" label={`Edit ${name}`} title="Edit">
        <Icon name="edit" size={18} /> Edit
      </LeadLink>
      <LeadLink lead={lead} page="bill" className="row-action" label={`Bill for ${name}`} title="Bill">
        <Icon name="bill" size={18} /> Bill
      </LeadLink>
      {isRemoval(lead) && isBooked(lead.bookingStatus) && <NextSet lead={lead} />}
    </div>
  );
}

function NextSet({ lead }: { lead: RemovalLead }) {
  const [adding, setAdding] = useState(false);
  const [next] = openSets(lead);
  if (!next) return null;
  return (
    <>
      <button
        type="button"
        className="row-action"
        aria-label={`Add ${next} for ${lead.customerName}`}
        title={`Add ${next}`}
        onClick={() => setAdding(true)}
      >
        <Icon name="removals" size={18} /> {next}
      </button>
      {adding && <AddSetDialog lead={lead} onClose={() => setAdding(false)} />}
    </>
  );
}
