import { useSearchParams } from 'react-router-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { BookingCalendar } from '../calendar/BookingCalendar';
import { appointmentText } from '../calendar/appointments';
import { ServiceFilter, useServiceFilter } from '../calendar/ServiceFilter';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { Paged } from '../components/Paged';
import { StatusBadge } from '../components/StatusBadge';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { LeadActions } from '../leads/LeadActions';
import { ContactCell, CustomerCell, LeadLink, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { ServiceNumbersCard } from '../leads/ServiceNumbersCard';
import { BOOKING_STAGES, bookingStage } from '../leads/workflow';
import { addedNumbers } from '../billing/added';
import { reminderFor } from '../reminders/reminders';
import { BRANCHES, type BookingStatus, type IsoDate, type Lead } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';

function serviceNumberText(lead: Lead): string {
  const added = addedNumbers(lead).flatMap(({ service, actualId }) =>
    actualId === null ? [] : [`${service} ${actualId}`],
  );
  return [lead.actualId ?? 'Not set', ...added].join(', ');
}

const COMPLETED_COLUMNS: readonly Column<Lead>[] = [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Service', render: serviceText },
  { header: 'Service no.', render: serviceNumberText },
  {
    header: 'Completed',
    render: (lead) => (lead.bookingCompletedDate ? formatDate(lead.bookingCompletedDate) : 'Not set'),
  },
  { header: 'Artist', render: (lead) => lead.tattooDetails?.artist || lead.artist || 'Not set' },
  {
    header: 'Amount',
    render: (lead) => (lead.actualBudget === null ? 'Not set' : formatRupees(lead.actualBudget)),
  },
  {
    header: 'Rating',
    render: (lead) => (lead.starRating === null ? 'Not rated' : `${lead.starRating} of 5`),
  },
  { header: 'Lead status', render: (lead) => <StatusBadge status={lead.leadStatus} /> },
  { header: 'Actions', render: (lead) => <LeadActions lead={lead} /> },
];

const CANCELLED_COLUMNS: readonly Column<Lead>[] = [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
  { header: 'Service', render: serviceText },
  { header: 'Lead status', render: (lead) => <StatusBadge status={lead.leadStatus} /> },
  { header: 'Remarks', render: (lead) => lead.remarks || 'None' },
];

/** Says how an appointment stands today, so a missed one cannot be overlooked. */
function DayBadge({ lead, today }: { lead: Lead; today: IsoDate }) {
  if (!lead.appointmentDate) return <span className="badge badge-warm">Fix a day</span>;
  const late = daysBetween(lead.appointmentDate, today);
  if (late === 0) return <span className="badge badge-warm">Today</span>;
  return late > 0 ? (
    <span className="badge badge-bad">Missed, {late === 1 ? '1 day ago' : `${late} days ago`}</span>
  ) : null;
}

/** Only who, what and when. A click opens the details, where the booking is completed or cancelled. */
function BookingCard({ lead, today }: { lead: Lead; today: IsoDate }) {
  const missed = reminderFor(lead, today) === 'appointment-missed';
  return (
    <LeadLink lead={lead} page="view" className={missed ? 'booking booking-missed' : 'booking'}>
      <strong>{lead.customerName}</strong>
      <span>{serviceText(lead)}</span>
      <span className="booking-when">
        {appointmentText(lead)}
        <DayBadge lead={lead} today={today} />
      </span>
    </LeadLink>
  );
}

/** Appointments are cards here, so each column shows fewer than a table does. */
const COLUMN_SIZE = 10;

/** Everyone who paid an advance: on the calendar, by what is next, and once finished or cancelled. */
export function AppointmentsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params] = useSearchParams();
  const today = useToday();
  const { service, matches } = useServiceFilter();
  const mayNumber = can(useSignedInUser(), 'manage');
  const view = params.get('view');
  const current =
    view === 'booked' || view === 'completed' || view === 'cancelled' || (view === 'numbers' && mayNumber)
      ? view
      : 'calendar';

  const inBranch = filterByBranch(leads, branch);
  const withStatus = (status: BookingStatus) =>
    inBranch.filter((lead) => lead.bookingStatus === status && matches(lead));
  const completed = withStatus('Completed').sort((a, b) =>
    (b.bookingCompletedDate ?? '').localeCompare(a.bookingCompletedDate ?? ''),
  );
  const cancelled = withStatus('Cancelled').reverse();
  // Once the work is done only the balance is left, and Billing lists that
  const booked = withStatus('Advance Received').filter((lead) => !lead.bookingCompletedDate);

  return (
    <>
      <div className="page-title">
        <h1>Appointments</h1>
        <p>{place}. Booked once the advance is paid, completed once everything is paid.</p>
      </div>
      <ViewTabs
        label="Appointment lists"
        tabs={[
          { view: 'calendar', label: 'Calendar' },
          { view: 'booked', label: 'Booked', count: booked.length },
          { view: 'completed', label: 'Completed', count: completed.length },
          { view: 'cancelled', label: 'Cancelled', count: cancelled.length },
          ...(mayNumber ? [{ view: 'numbers', label: 'Service numbers' } as const] : []),
        ]}
        current={current}
      />

      {current !== 'numbers' && <ServiceFilter />}
      {current === 'calendar' && <BookingCalendar leads={inBranch} />}
      {current === 'booked' && (
        <div className="board">
          {BOOKING_STAGES.map(({ stage, title }) => {
            // Nearest appointment first, then those without one
            const items = booked
              .filter((lead) => bookingStage(lead, today) === stage)
              .sort((a, b) =>
                (a.appointmentDate ?? '9999').localeCompare(b.appointmentDate ?? '9999'),
              );
            return (
              <section key={stage} className="board-column" aria-label={title}>
                <header>
                  <h2>
                    {title} <span className="count">{items.length}</span>
                  </h2>
                </header>
                {items.length === 0 && <p className="empty">No appointments here.</p>}
                <Paged
                  items={items}
                  label={title}
                  size={COLUMN_SIZE}
                  param={`page-${stage}`}
                >
                  {(visible) => (
                    <ul>
                      {visible.map((lead) => (
                        <li key={lead.leadId}>
                          <BookingCard lead={lead} today={today} />
                        </li>
                      ))}
                    </ul>
                  )}
                </Paged>
              </section>
            );
          })}
        </div>
      )}
      {current === 'numbers' &&
        BRANCHES.filter((item) => branch === 'All' || item === branch).map((item) => (
          <ServiceNumbersCard key={item} branch={item} />
        ))}
      {current === 'completed' && (
        <Card
          title="Completed"
          description={`${formatRupees(
            completed.reduce((sum, lead) => sum + (lead.actualBudget ?? 0), 0),
          )} in total`}
        >
          <DataTable
            label="Completed appointments"
            columns={COMPLETED_COLUMNS}
            rows={completed}
            rowKey={(lead) => lead.leadId}
            emptyMessage={service ? `No completed ${service} appointments.` : 'No completed appointments yet.'}
          />
        </Card>
      )}
      {current === 'cancelled' && (
        <Card title="Cancelled">
          <DataTable
            label="Cancelled appointments"
            columns={CANCELLED_COLUMNS}
            rows={cancelled}
            rowKey={(lead) => lead.leadId}
            emptyMessage={service ? `No cancelled ${service} appointments.` : 'No cancelled appointments.'}
          />
        </Card>
      )}
    </>
  );
}
