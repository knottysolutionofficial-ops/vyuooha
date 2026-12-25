import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SharedCheckbox, UploadedCheckbox } from '../clients/DoneCheckboxes';
import { groupPeople, matchesSearch, visitDates, type Person } from '../clients/people';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { withoutPages } from '../components/Paged';
import { TextField } from '../components/TextField';
import { ViewTabs } from '../components/ViewTabs';
import { receivedFrom } from '../billing/bill';
import { useLayout } from '../layout/AppLayout';
import { LeadActions } from '../leads/LeadActions';
import { ContactCell, CustomerCell, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { isClient } from '../leads/workflow';
import type { Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { formatRupees } from '../utils/money';

/** The latest lead that made this person a client. */
const clientLead = ({ leads }: Person) => leads.find(isClient) ?? leads[0];

const CLIENT_COLUMNS: readonly Column<Person>[] = [
  { header: 'Client', render: (person) => <CustomerCell lead={clientLead(person)} /> },
  { header: 'Contact', render: (person) => <ContactCell lead={clientLead(person)} /> },
  {
    header: 'Services done',
    render: ({ leads }) =>
      [...new Set(leads.filter((lead) => lead.leadStatus === 'Completed').map(serviceText))].join(
        '; ',
      ),
  },
  { header: 'Visits', render: ({ leads }) => <strong>{visitDates(leads).length}</strong> },
  {
    header: 'Last visit',
    render: ({ leads }) => {
      const [last] = visitDates(leads);
      return last ? formatDate(last) : 'Not set';
    },
  },
  { header: 'Paid', render: ({ leads }) => formatRupees(receivedFrom(leads)) },
  { header: 'Actions', render: (person) => <LeadActions lead={clientLead(person)} /> },
];

const WAITING_COLUMNS: readonly Column<Lead>[] = [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
  { header: 'Service', render: serviceText },
  {
    header: 'Completed',
    render: (lead) => (lead.bookingCompletedDate ? formatDate(lead.bookingCompletedDate) : 'Not set'),
  },
  { header: 'Client', render: (lead) => <SharedCheckbox lead={lead} /> },
  { header: 'Social media', render: (lead) => <UploadedCheckbox lead={lead} /> },
  { header: 'Actions', render: (lead) => <LeadActions lead={lead} /> },
];

/** Customers whose work is completed, shared with them and uploaded. */
export function ClientsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params, setParams] = useSearchParams();
  // Not kept in the address, because it can be an Aadhaar number
  const [search, setSearch] = useState('');
  const current = params.get('view') === 'waiting' ? 'waiting' : 'clients';

  const inBranch = filterByBranch(leads, branch);
  const clients = groupPeople(inBranch)
    .filter((person) => person.leads.some(isClient))
    .filter((person) => person.leads.some((lead) => matchesSearch(lead, search)))
    .sort((a, b) =>
      (visitDates(b.leads)[0] ?? '').localeCompare(visitDates(a.leads)[0] ?? ''),
    );
  const waiting = inBranch
    .filter((lead) => lead.leadStatus === 'Completed' && !isClient(lead))
    .filter((lead) => matchesSearch(lead, search))
    .sort((a, b) => (b.bookingCompletedDate ?? '').localeCompare(a.bookingCompletedDate ?? ''));

  return (
    <>
      <div className="page-title">
        <h1>Clients</h1>
        <p>{place}. Work completed, shared with the client and uploaded to social media.</p>
      </div>
      <ViewTabs
        label="Client lists"
        tabs={[
          { view: 'clients', label: 'Clients', count: clients.length },
          { view: 'waiting', label: 'Share or upload left', count: waiting.length },
        ]}
        current={current}
      />
      <Card title={current === 'clients' ? 'Clients' : 'Share or upload left'}>
        <div className="form-grid filters">
          <TextField
            label="Search"
            type="search"
            placeholder="Name, mobile or full Aadhaar"
            autoComplete="off"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setParams(withoutPages, { replace: true });
            }}
          />
        </div>
        {current === 'clients' ? (
          <DataTable
            label="Clients"
            columns={CLIENT_COLUMNS}
            rows={clients}
            rowKey={(person) => person.key}
            emptyMessage={
              waiting.length > 0
                ? 'No clients here yet. Look in "Share or upload left".'
                : 'No clients match.'
            }
          />
        ) : (
          <DataTable
            label="Share or upload left"
            columns={WAITING_COLUMNS}
            rows={waiting}
            rowKey={(lead) => lead.leadId}
            emptyMessage="Nothing left to share or upload."
          />
        )}
      </Card>
    </>
  );
}
