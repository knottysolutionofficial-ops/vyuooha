import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { clientsIn, matchesSearch, visitDates, type Person } from '../clients/people';
import { BookAgainLink } from '../clients/BookAgainLink';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { Icon } from '../components/Icon';
import { withoutPages } from '../components/Paged';
import { TextField } from '../components/TextField';
import { receivedFrom } from '../billing/bill';
import { useLayout } from '../layout/AppLayout';
import { LeadActions } from '../leads/LeadActions';
import { ContactCell, CustomerCell, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { isClient } from '../leads/workflow';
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
      [...new Set(leads.filter((lead) => lead.bookingStatus === 'Completed').map(serviceText))].join(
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
  {
    header: 'Actions',
    render: (person) => (
      <div className="row-actions">
        <BookAgainLink lead={clientLead(person)} className="row-action">
          <Icon name="bookings" size={18} /> Book again
        </BookAgainLink>
        <LeadActions lead={clientLead(person)} />
      </div>
    ),
  },
];

/** Customers whose work is done, fully paid and finished on social media. */
export function ClientsPage() {
  const { branch, place } = useLayout();
  const me = useSignedInUser();
  const { leads } = useLeads();
  const [, setParams] = useSearchParams();
  // Not kept in the address, because it can be an Aadhaar number
  const [search, setSearch] = useState('');

  const inBranch = filterByBranch(leads, branch);
  const clients = clientsIn(inBranch)
    .filter((person) => person.leads.some((lead) => matchesSearch(lead, search)))
    .sort((a, b) =>
      (visitDates(b.leads)[0] ?? '').localeCompare(visitDates(a.leads)[0] ?? ''),
    );
  const waiting = inBranch.filter((lead) => lead.leadStatus === 'Post Pending').length;

  return (
    <>
      <div className="page-title">
        <h1>Customers</h1>
        <p>
          {place}. Work done, fully paid and the post finished.{' '}
          {waiting > 0 &&
            (can(me, 'posts') ? (
              <Link to="/posts">{waiting} more waiting in Posts</Link>
            ) : (
              `${waiting} more waiting for their post.`
            ))}
        </p>
      </div>
      <Card title="All clients" description={`${clients.length} shown`}>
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
        <DataTable
          label="Clients"
          columns={CLIENT_COLUMNS}
          rows={clients}
          rowKey={(person) => person.key}
          emptyMessage="No clients match."
        />
      </Card>
    </>
  );
}
