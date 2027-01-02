import { useState } from 'react';
import { Icon } from '../components/Icon';
import { RowMenu } from '../components/RowMenu';
import { AddSetDialog } from '../removals/AddSetDialog';
import { isRemoval, openSets } from '../removals/sittings';
import type { Lead } from '../types/lead';
import { LeadLink } from './LeadCells';
import { isBooked } from './workflow';

/** View, Edit and Bill behind three dots, for rows that already have a main button. */
export function LeadMenu({ lead }: { lead: Lead }) {
  const [adding, setAdding] = useState(false);
  const name = lead.customerName;
  const removal = isRemoval(lead) && isBooked(lead.bookingStatus) ? lead : null;
  const next = removal ? openSets(removal)[0] : undefined;

  return (
    <>
      <RowMenu label={`More for ${name}`} title="View, edit or bill">
        {(close) => (
          <>
            <LeadLink lead={lead} page="view" className="row-action" label={`View ${name}`}>
              <Icon name="view" size={18} /> View
            </LeadLink>
            <LeadLink lead={lead} className="row-action" label={`Edit ${name}`}>
              <Icon name="edit" size={18} /> Edit
            </LeadLink>
            <LeadLink lead={lead} page="bill" className="row-action" label={`Bill for ${name}`}>
              <Icon name="bill" size={18} /> Bill
            </LeadLink>
            {next && (
              <button
                type="button"
                className="row-action"
                aria-label={`Add ${next} for ${name}`}
                onClick={() => {
                  close();
                  setAdding(true);
                }}
              >
                <Icon name="removals" size={18} /> Add {next}
              </button>
            )}
          </>
        )}
      </RowMenu>
      {adding && removal && <AddSetDialog lead={removal} onClose={() => setAdding(false)} />}
    </>
  );
}
