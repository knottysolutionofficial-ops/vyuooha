import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { matchesSearch } from '../clients/people';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { SelectField } from '../components/SelectField';
import { withoutPages } from '../components/Paged';
import { TextField } from '../components/TextField';
import { useLayout } from '../layout/AppLayout';
import { BookAppointmentDialog } from '../leads/BookAppointmentDialog';
import { LeadActions } from '../leads/LeadActions';
import { ContactCell, CustomerCell, StatusCell } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { AddSetDialog } from '../removals/AddSetDialog';
import { isRemoval, openSets, type RemovalLead } from '../removals/sittings';
import { LEAD_STATUSES, SETS } from '../types/lead';
import { formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';

const NONE_YET = 'None yet';

/** Every removal customer with one ID and all their sets, so the next set goes on the same record. */
export function RemovalsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params, setParams] = useSearchParams();
  // Not kept in the address, because it can be an Aadhaar number
  const [search, setSearch] = useState('');
  const [booking, setBooking] = useState<RemovalLead | null>(null);
  const [adding, setAdding] = useState<RemovalLead | null>(null);

  const filter = (name: string) => ({
    value: params.get(name) ?? '',
    onChange: (event: { target: { value: string } }) => {
      const next = withoutPages(params);
      if (event.target.value) next.set(name, event.target.value);
      else next.delete(name);
      setParams(next, { replace: true });
    },
  });
  const sets = filter('sets');
  const status = filter('status');

  const lastDay = (lead: RemovalLead) => lead.sittings.at(-1)?.date ?? lead.date;
  const rows = filterByBranch(leads, branch)
    .filter(isRemoval)
    .filter((lead) => lead.leadStatus !== 'Lost' && matchesSearch(lead, search))
    .filter((lead) => !sets.value || (lead.sittings.at(-1)?.set ?? NONE_YET) === sets.value)
    .filter((lead) => !status.value || lead.leadStatus === status.value)
    .sort((a, b) => lastDay(b).localeCompare(lastDay(a)));

  const columns: readonly Column<RemovalLead>[] = [
    { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
    { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
    {
      header: 'Sets done',
      render: ({ sittings }) =>
        sittings.length === 0 ? (
          <span className="muted">None yet</span>
        ) : (
          <ul>
            {sittings.map(({ set, date }) => (
              <li key={set}>
                <strong>{set}</strong> <span className="muted">{formatDate(date)}</span>
              </li>
            ))}
          </ul>
        ),
    },
    { header: 'Lead status', render: (lead) => <StatusCell lead={lead} /> },
    {
      header: 'Next set',
      render: (lead) => {
        const [next] = openSets(lead);
        if (lead.bookingStatus === 'Pending') {
          return (
            <Button
              className="button-secondary button-small"
              aria-label={`Take advance from ${lead.customerName}`}
              onClick={() => setBooking(lead)}
            >
              Take advance
            </Button>
          );
        }
        return next ? (
          <Button
            className="button-secondary button-small"
            aria-label={`Add ${next} for ${lead.customerName}`}
            onClick={() => setAdding(lead)}
          >
            Add {next}
          </Button>
        ) : (
          'All sets done'
        );
      },
    },
    { header: 'Actions', render: (lead) => <LeadActions lead={lead} /> },
  ];

  return (
    <>
      <div className="page-title">
        <h1>Removals</h1>
        <p>{place}. Find the customer, then add the next set to the same ID.</p>
      </div>
      <Card title="Removal customers" description={`${rows.length} shown`}>
        <div className="form-grid filters">
          <TextField
            label="Search"
            type="search"
            placeholder="Mobile, full Aadhaar or name"
            autoComplete="off"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setParams(withoutPages, { replace: true });
            }}
          />
          <SelectField
            label="Last set done"
            options={[NONE_YET, ...SETS]}
            placeholder="All sets"
            {...sets}
          />
          <SelectField
            label="Lead status"
            options={LEAD_STATUSES.filter((item) => item !== 'Lost')}
            placeholder="All statuses"
            {...status}
          />
        </div>
        <DataTable
          label="Removal customers"
          columns={columns}
          rows={rows}
          rowKey={(lead) => lead.leadId}
          emptyMessage="No removal customer matches."
        />
      </Card>
      {booking && <BookAppointmentDialog lead={booking} onClose={() => setBooking(null)} />}
      {adding && <AddSetDialog lead={adding} onClose={() => setAdding(null)} />}
    </>
  );
}
