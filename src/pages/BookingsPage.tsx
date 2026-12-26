import { useSearchParams } from 'react-router-dom';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { Paged } from '../components/Paged';
import { StatusBadge } from '../components/StatusBadge';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { useNotify } from '../layout/NoticeContext';
import { LeadActions } from '../leads/LeadActions';
import { ContactCell, CustomerCell, LeadLink, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { TattooNumberCard } from '../leads/TattooNumberCard';
import { BOOKING_STAGES, bookingStage } from '../leads/workflow';
import { amountsOf } from '../billing/bill';
import { reminderFor } from '../reminders/reminders';
import { BRANCHES, type BookingStatus, type IsoDate, type Lead } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { filterByBranch, formatTattooNumber } from '../utils/leads';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';

function tattooNumberText(lead: Lead): string {
  if (lead.service !== 'Tattoo') return 'None';
  return lead.actualId === null ? 'Waiting' : formatTattooNumber(lead.branch, lead.actualId);
}

const COMPLETED_COLUMNS: readonly Column<Lead>[] = [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Service', render: serviceText },
  { header: 'Tattoo no.', render: tattooNumberText },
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
  if (lead.bookingCompletedDate) return null;
  if (!lead.appointmentDate) return <span className="badge badge-warm">Fix a day</span>;
  const late = daysBetween(lead.appointmentDate, today);
  if (late === 0) return <span className="badge badge-warm">Today</span>;
  return late > 0 ? (
    <span className="badge badge-bad">Missed, {late === 1 ? '1 day ago' : `${late} days ago`}</span>
  ) : null;
}

/** Bookings are tall cards, so each column shows fewer than a table does. */
const COLUMN_SIZE = 10;

export function BookingsPage() {
  const { branch, place } = useLayout();
  const { leads, updateLead } = useLeads();
  const notify = useNotify();
  const [params] = useSearchParams();
  const today = useToday();
  const view = params.get('view');
  const current = view === 'completed' || view === 'cancelled' ? view : 'active';

  const bookings = filterByBranch(leads, branch);
  const withStatus = (status: BookingStatus) =>
    bookings.filter((lead) => lead.bookingStatus === status);
  const completed = withStatus('Completed').sort((a, b) =>
    (b.bookingCompletedDate ?? '').localeCompare(a.bookingCompletedDate ?? ''),
  );
  const cancelled = withStatus('Cancelled').reverse();
  const active = withStatus('Advance Received');

  const cancel = (lead: Lead) =>
    notify(
      `${lead.customerName}: booking cancelled and lead marked Lost. The advance stays on the bill, so remove it there if you gave it back.`,
      updateLead(lead, { bookingStatus: 'Cancelled', followUpDate: null }),
    );

  return (
    <>
      <div className="page-title">
        <h1>Bookings</h1>
        <p>{place}. Booked once the advance is paid, completed once everything is paid.</p>
      </div>
      <ViewTabs
        label="Booking lists"
        tabs={[
          { view: 'active', label: 'Active', count: active.length },
          { view: 'completed', label: 'Completed', count: completed.length },
          { view: 'cancelled', label: 'Cancelled', count: cancelled.length },
        ]}
        current={current}
      />

      {current === 'active' && (
        <div className="board">
          {BOOKING_STAGES.map(({ stage, title }) => {
            // Nearest appointment first, then those without one
            const items = active
              .filter((lead) => bookingStage(lead, today) === stage)
              .sort((a, b) =>
                (a.appointmentDate ?? '9999').localeCompare(b.appointmentDate ?? '9999'),
              );
            const left = items.reduce((sum, lead) => sum + amountsOf(lead).balance, 0);
            return (
              <section key={stage} className="board-column" aria-label={title}>
                <header>
                  <h2>
                    {title} <span className="count">{items.length}</span>
                  </h2>
                  <p>{formatRupees(left)} to collect</p>
                </header>
                {items.length === 0 && <p className="empty">No bookings here.</p>}
                <Paged
                  items={items}
                  label={title}
                  size={COLUMN_SIZE}
                  param={`page-${stage}`}
                >
                  {(visible) => (
                    <ul>
                      {visible.map((lead) => (
                        <li
                          key={lead.leadId}
                          className={
                            reminderFor(lead, today) === 'appointment-missed'
                              ? 'booking booking-missed'
                              : 'booking'
                          }
                        >
                          <div className="booking-top">
                            <CustomerCell lead={lead} />
                            <strong>{formatRupees(amountsOf(lead).total)}</strong>
                          </div>
                          <p>{serviceText(lead)}</p>
                          <p className="muted">{lead.artist || 'No artist chosen'}</p>
                          <p>
                            Paid {formatRupees(amountsOf(lead).paid)}, balance{' '}
                            {formatRupees(amountsOf(lead).balance)}
                          </p>
                          <p>
                            {lead.appointmentDate
                              ? `Appointment ${formatDate(lead.appointmentDate)}`
                              : 'No appointment date'}{' '}
                            <DayBadge lead={lead} today={today} />
                          </p>
                          {lead.bookingConfirmedDate && (
                            <p className="muted">Booked on {formatDate(lead.bookingConfirmedDate)}</p>
                          )}
                          <div className="booking-actions">
                            {stage === 'balance' ? (
                              <LeadLink
                                lead={lead}
                                page="bill"
                                className="button button-secondary button-small"
                                label={`Take payment: ${lead.customerName}`}
                              >
                                Take payment
                              </LeadLink>
                            ) : (
                              <LeadLink
                                lead={lead}
                                complete
                                section="booking"
                                className="button button-secondary button-small"
                                label={`Complete: ${lead.customerName}`}
                              >
                                Complete
                              </LeadLink>
                            )}
                            {stage !== 'balance' && (
                              <button
                                type="button"
                                className="text-button"
                                aria-label={`Cancel booking: ${lead.customerName}`}
                                onClick={() => cancel(lead)}
                              >
                                Cancel booking
                              </button>
                            )}
                          </div>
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
      {current === 'completed' && (
        <div className={branch === 'All' ? 'charts' : undefined}>
          {BRANCHES.filter((item) => branch === 'All' || item === branch).map((item) => (
            <TattooNumberCard key={item} branch={item} />
          ))}
        </div>
      )}
      {current === 'completed' && (
        <Card
          title="Completed"
          description={`${formatRupees(
            completed.reduce((sum, lead) => sum + (lead.actualBudget ?? 0), 0),
          )} in total`}
        >
          <DataTable
            label="Completed bookings"
            columns={COMPLETED_COLUMNS}
            rows={completed}
            rowKey={(lead) => lead.leadId}
            emptyMessage="No completed bookings yet."
          />
        </Card>
      )}
      {current === 'cancelled' && (
        <Card title="Cancelled">
          <DataTable
            label="Cancelled bookings"
            columns={CANCELLED_COLUMNS}
            rows={cancelled}
            rowKey={(lead) => lead.leadId}
            emptyMessage="No cancelled bookings."
          />
        </Card>
      )}
    </>
  );
}
