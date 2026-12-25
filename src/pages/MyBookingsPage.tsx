import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TattooDetailsDialog, type TattooLead } from '../artist/TattooDetailsDialog';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { ViewTabs } from '../components/ViewTabs';
import { serviceText } from '../leads/serviceText';
import { useLeads } from '../leads/LeadsContext';
import { artistOf, isBooked } from '../leads/workflow';
import type { Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';

/** An artist's own customers, once the advance is paid. Phone numbers, Aadhaar and money are left
    out on purpose: the admins handle those. */
export function MyBookingsPage() {
  const me = useSignedInUser();
  const { leads } = useLeads();
  const [params] = useSearchParams();
  const [editing, setEditing] = useState<TattooLead | null>(null);
  const today = toIsoDate(new Date());
  const current = params.get('view') === 'finished' ? 'finished' : 'booked';

  const mine = leads.filter((lead) => artistOf(lead) === me.name && isBooked(lead.bookingStatus));
  const booked = mine
    .filter((lead) => !lead.bookingCompletedDate)
    .sort((a, b) => (a.appointmentDate ?? '9999').localeCompare(b.appointmentDate ?? '9999'));
  const finished = mine
    .filter((lead) => lead.bookingCompletedDate)
    .sort((a, b) => (b.bookingCompletedDate ?? '').localeCompare(a.bookingCompletedDate ?? ''));

  const columns: readonly Column<Lead>[] = [
    {
      header: 'Customer',
      render: (lead) => (
        <div>
          <strong>{lead.customerName}</strong>
          <span className="cell-note">{lead.leadId}</span>
        </div>
      ),
    },
    { header: 'Service', render: serviceText },
    { header: 'Branch', render: (lead) => lead.branch },
    current === 'booked'
      ? {
          header: 'Appointment',
          render: ({ appointmentDate }) =>
            appointmentDate === today ? (
              <strong>Today</strong>
            ) : appointmentDate ? (
              formatDate(appointmentDate)
            ) : (
              'Not fixed'
            ),
        }
      : {
          header: 'Work done',
          render: ({ bookingCompletedDate }) =>
            bookingCompletedDate ? formatDate(bookingCompletedDate) : 'Not set',
        },
    {
      header: 'Tattoo details',
      render: ({ service, tattooDetails }) => {
        if (service !== 'Tattoo') return <span className="muted">Not a tattoo</span>;
        if (!tattooDetails?.tattooType) return <span className="late">Not filled in</span>;
        const { tattooType, designDescription, bodyPlacement, size } = tattooDetails;
        return (
          <div>
            {tattooType}
            <span className="cell-note">
              {[bodyPlacement, size, designDescription].filter(Boolean).join(', ')}
            </span>
          </div>
        );
      },
    },
    {
      header: 'Action',
      render: (lead) =>
        lead.service === 'Tattoo' ? (
          <Button
            className="button-secondary button-small"
            aria-label={`Tattoo details for ${lead.customerName}`}
            onClick={() => setEditing(lead)}
          >
            {lead.tattooDetails?.tattooType ? 'Edit details' : 'Add details'}
          </Button>
        ) : (
          <span className="muted">None</span>
        ),
    },
  ];

  return (
    <>
      <div className="page-title">
        <h1>My bookings</h1>
        <p>{me.name}. Customers booked with you, once their advance is paid.</p>
      </div>
      <ViewTabs
        label="My booking lists"
        tabs={[
          { view: 'booked', label: 'Booked', count: booked.length },
          { view: 'finished', label: 'Finished', count: finished.length },
        ]}
        current={current}
      />
      <Card title={current === 'booked' ? 'Booked' : 'Finished'}>
        <DataTable
          label="My bookings"
          columns={columns}
          rows={current === 'booked' ? booked : finished}
          rowKey={(lead) => lead.leadId}
          emptyMessage={
            current === 'booked' ? 'No one is booked with you yet.' : 'No finished work yet.'
          }
        />
      </Card>
      {editing && <TattooDetailsDialog lead={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
