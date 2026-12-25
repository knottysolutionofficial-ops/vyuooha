import { Icon } from '../components/Icon';
import type { Lead } from '../types/lead';
import { LeadLink } from './LeadCells';

/** Small View, Edit and Bill icons at the end of a row. */
export function LeadActions({ lead }: { lead: Lead }) {
  const name = lead.customerName;
  return (
    <div className="row-actions">
      <LeadLink lead={lead} page="view" className="row-action" label={`View ${name}`} title="View">
        <Icon name="view" size={18} />
      </LeadLink>
      <LeadLink lead={lead} className="row-action" label={`Edit ${name}`} title="Edit">
        <Icon name="edit" size={18} />
      </LeadLink>
      <LeadLink lead={lead} page="bill" className="row-action" label={`Bill for ${name}`} title="Bill">
        <Icon name="bill" size={18} />
      </LeadLink>
    </div>
  );
}
