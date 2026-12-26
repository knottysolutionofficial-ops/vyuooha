import { Link, useSearchParams } from 'react-router-dom';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { withoutPages } from '../components/Paged';
import { SelectField } from '../components/SelectField';
import { StatusBadge } from '../components/StatusBadge';
import { TextField } from '../components/TextField';
import { useLayout } from '../layout/AppLayout';
import { LeadActions } from '../leads/LeadActions';
import { ContactCell, CustomerCell, serviceText, StatusCell } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { followUpView } from '../leads/workflow';
import { INTEREST_LEVELS, LEAD_STATUSES, SERVICES, SETS, type IsoDate, type Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';

const columnsFor = (today: IsoDate): readonly Column<Lead>[] => [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
  { header: 'Service', render: serviceText },
  { header: 'Lead status', render: (lead) => <StatusCell lead={lead} /> },
  { header: 'Booking', render: (lead) => <StatusBadge status={lead.bookingStatus} /> },
  {
    header: 'Follow-up date',
    render: (lead) => (
      <div>
        {lead.followUpDate ? formatDate(lead.followUpDate) : 'Not set'}
        {followUpView(lead, today) === 'overdue' && <span className="cell-note late">Overdue</span>}
      </div>
    ),
  },
  { header: 'Actions', render: (lead) => <LeadActions lead={lead} /> },
];

export function LeadsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const today = useToday();
  // Kept in the address, so other pages can link to a filtered list and Back restores it.
  const [params, setParams] = useSearchParams();
  const filter = (name: string) => ({
    value: params.get(name) ?? '',
    onChange: (event: { target: { value: string } }) => {
      const next = withoutPages(params);
      if (event.target.value) next.set(name, event.target.value);
      else next.delete(name);
      if (next.get('service') !== 'Removal') next.delete('set');
      setParams(next, { replace: true });
    },
  });
  const search = filter('search');
  const status = filter('status');
  const service = filter('service');
  const interest = filter('interest');
  const set = filter('set');

  const text = search.value.trim().toLowerCase();
  const digits = text.replace(/\s/g, '');
  const inBranch = filterByBranch(leads, branch);
  /** Finished leads live in Clients. Searching or choosing Completed still finds them here, and so does
      choosing Removal, because a finished set is often followed by the next one. */
  const withClients =
    text !== '' || status.value === 'Completed' || service.value === 'Removal';
  const clientCount = inBranch.filter((lead) => lead.leadStatus === 'Completed').length;
  const shown = inBranch
    .filter((lead) => withClients || lead.leadStatus !== 'Completed')
    .filter(
      (lead) =>
        (!text ||
          lead.customerName.toLowerCase().includes(text) ||
          lead.leadId.toLowerCase().includes(text) ||
          lead.mobile.replace(/\s/g, '').includes(digits)) &&
        (!status.value || lead.leadStatus === status.value) &&
        (!service.value || lead.service === service.value) &&
        (!set.value || lead.set === set.value) &&
        (!interest.value || lead.interest === interest.value),
    )
    .reverse(); // newest first

  return (
    <>
      <div className="page-title page-title-actions">
        <div>
          <h1>Leads</h1>
          <p>
            {place}.{' '}
            {clientCount > 0 && <Link to="/clients">{clientCount} completed are in Clients</Link>}
          </p>
        </div>
        <Link to="/leads/new" className="button">
          Add lead
        </Link>
      </div>

      <Card title={withClients ? 'All leads' : 'Open leads'} description={`${shown.length} shown`}>
        <div className="form-grid filters">
          <TextField label="Search" type="search" placeholder="Name, mobile or lead ID" {...search} />
          <SelectField
            label="Lead status"
            options={LEAD_STATUSES}
            placeholder="All statuses"
            {...status}
          />
          <SelectField label="Service" options={SERVICES} placeholder="All services" {...service} />
          {service.value === 'Removal' && (
            <SelectField label="Set" options={SETS} placeholder="All sets" {...set} />
          )}
          <SelectField
            label="Interest"
            options={INTEREST_LEVELS}
            placeholder="All levels"
            {...interest}
          />
        </div>
        <DataTable
          label="Leads"
          columns={columnsFor(today)}
          rows={shown}
          rowKey={(lead) => lead.leadId}
          isLate={(lead) => followUpView(lead, today) === 'overdue'}
          emptyMessage="No leads match these filters."
        />
      </Card>
    </>
  );
}
