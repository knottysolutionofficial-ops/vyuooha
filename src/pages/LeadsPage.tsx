import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { isNumber, matchesSearch } from '../clients/people';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { Filters } from '../components/Filters';
import { withoutPages } from '../components/Paged';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useLayout } from '../layout/AppLayout';
import { LeadMenu } from '../leads/LeadMenu';
import { ContactCell, CustomerCell, serviceText } from '../leads/LeadCells';
import { NextStepButton, NextStepText } from '../reminders/NextStep';
import { useLeads } from '../leads/LeadsContext';
import { followUpView } from '../leads/workflow';
import { LEAD_STATUSES, SERVICES, SETS, type Lead } from '../types/lead';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';

const COLUMNS: readonly Column<Lead>[] = [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
  { header: 'Service', render: serviceText },
  { header: 'Next step', render: (lead) => <NextStepText lead={lead} /> },
  {
    header: 'Actions',
    render: (lead) => (
      <div className="lead-buttons">
        <NextStepButton lead={lead} />
        <LeadMenu lead={lead} />
      </div>
    ),
  },
];

export function LeadsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const today = useToday();
  // Kept in the address, so other pages can link to a filtered list and Back restores it.
  const [params, setParams] = useSearchParams();
  // Except a mobile or Aadhaar number, which is private. Back restores that too
  const { state }: { state: unknown } = useLocation();
  const number =
    state && typeof state === 'object' && 'search' in state && typeof state.search === 'string' ? state.search : '';
  const filter = (name: string) => ({
    value: params.get(name) ?? '',
    onChange: (event: { target: { value: string } }) => {
      const next = withoutPages(params);
      if (event.target.value) next.set(name, event.target.value);
      else next.delete(name);
      if (next.get('service') !== 'Removal') next.delete('set');
      setParams(next, { replace: true, state });
    },
  });
  const search = {
    value: number || (params.get('search') ?? ''),
    onChange: ({ target: { value } }: { target: { value: string } }) => {
      const next = withoutPages(params);
      next.delete('search');
      if (value && !isNumber(value)) next.set('search', value);
      setParams(next, { replace: true, state: isNumber(value) ? { search: value } : null });
    },
  };
  const status = filter('status');
  const service = filter('service');
  const set = filter('set');

  const text = search.value.trim().toLowerCase();
  const inBranch = filterByBranch(leads, branch);
  /** Finished leads live in Customers. Searching or choosing Completed still finds them here, and so does
      choosing Removal, because a finished set is often followed by the next one. */
  const withClients =
    text !== '' || status.value === 'Completed' || service.value === 'Removal';
  const clientCount = inBranch.filter((lead) => lead.leadStatus === 'Completed').length;
  const shown = inBranch
    .filter((lead) => withClients || lead.leadStatus !== 'Completed')
    .filter(
      (lead) =>
        (matchesSearch(lead, text) || lead.leadId.toLowerCase().includes(text)) &&
        (!status.value || lead.leadStatus === status.value) &&
        (!service.value || lead.service === service.value) &&
        (!set.value || lead.set === set.value),
    )
    .reverse(); // newest first

  return (
    <>
      <div className="page-title page-title-actions">
        <div>
          <h1>Enquiries</h1>
          <p>
            {place}.{' '}
            {clientCount > 0 && <Link to="/clients">{clientCount} completed are in Customers</Link>}
          </p>
        </div>
        <Link to="/leads/new" className="button">
          Add lead
        </Link>
      </div>

      <Card title={withClients ? 'All leads' : 'Open leads'} description={`${shown.length} shown`}>
        <Filters
          active={[status, service, set].filter(({ value }) => value).length}
          search={
            <TextField label="Search" type="search" placeholder="Name, mobile or Aadhaar" {...search} />
          }
        >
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
        </Filters>
        <DataTable
          className="lead-cards"
          label="Leads"
          columns={COLUMNS}
          rows={shown}
          rowKey={(lead) => lead.leadId}
          isLate={(lead) => followUpView(lead, today) === 'overdue'}
          emptyMessage={
            isNumber(text)
              ? 'No leads match. To find someone by Aadhaar, enter all 12 digits.'
              : 'No leads match these filters.'
          }
        />
      </Card>
    </>
  );
}
