import { useSearchParams } from 'react-router-dom';
import { useSignedInUser } from '../auth/AuthContext';
import { appointmentText } from '../calendar/appointments';
import { AppointmentCalendar } from '../calendar/AppointmentCalendar';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { ViewTabs } from '../components/ViewTabs';
import { serviceText } from '../leads/serviceText';
import { useLeads } from '../leads/LeadsContext';
import { artistOf, isBooked } from '../leads/workflow';
import { useStock } from '../stock/StockContext';
import { WorkItemsButtons } from '../stock/WorkItemsCard';
import type { Lead } from '../types/lead';
import { formatDate, formatTime, toIsoDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';

/** An artist's own customers, once the advance is paid. Phone numbers, Aadhaar and money are left
    out on purpose: the admins handle those. The tattoo details come from the lead form, so they are
    only shown here. */
export function MyBookingsPage() {
  const me = useSignedInUser();
  const leads = filterByBranch(useLeads().leads, me.branch);
  const [params] = useSearchParams();
  const keepsStock = useStock().products.length > 0;
  const today = toIsoDate(new Date());
  const view = params.get('view');
  const current = view === 'finished' || view === 'booked' ? view : 'calendar';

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
          render: (lead) =>
            lead.appointmentDate === today ? (
              <strong>
                Today{lead.appointmentTime && `, ${formatTime(lead.appointmentTime)}`}
              </strong>
            ) : (
              (appointmentText(lead) ?? 'Not fixed')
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
        const { tattooType, designDescription, bodyPlacement, size } = tattooDetails ?? {};
        const others = [bodyPlacement, size, designDescription].filter(Boolean).join(', ');
        if (!tattooType && !others) return <span className="muted">Not in the lead yet</span>;
        return (
          <div>
            {tattooType}
            <span className="cell-note">
              {others}
            </span>
          </div>
        );
      },
    },
    ...(current === 'finished' && keepsStock
      ? [{ header: 'Items used', render: (lead: Lead) => <WorkItemsButtons lead={lead} /> }]
      : []),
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
          { view: 'calendar', label: 'Calendar' },
          { view: 'booked', label: 'Booked', count: booked.length },
          { view: 'finished', label: 'Finished', count: finished.length },
        ]}
        current={current}
      />
      {current === 'calendar' ? (
        <AppointmentCalendar
          leads={mine}
          renderName={(lead) => <strong>{lead.customerName}</strong>}
        />
      ) : (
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
      )}
    </>
  );
}
