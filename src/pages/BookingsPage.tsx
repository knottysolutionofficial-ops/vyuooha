import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { Paged } from '../components/Paged';
import { StatusBadge } from '../components/StatusBadge';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { useNotify } from '../layout/NoticeContext';
import { ConfirmBookingDialog } from '../leads/ConfirmBookingDialog';
import { LeadActions } from '../leads/LeadActions';
import { ContactCell, CustomerCell, LeadLink, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { TattooNumberCard } from '../leads/TattooNumberCard';
import { ACTIVE_BOOKINGS, isBooking, type LeadPatch } from '../leads/workflow';
import { bookingValue } from '../reports/report';
import { BRANCHES, type BookingStatus, type Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { filterByBranch, formatTattooNumber } from '../utils/leads';
import { formatRupees } from '../utils/money';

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
  { header: 'Actions', render: (lead) => <LeadActions lead={lead} /> },
];

const CANCELLED_COLUMNS: readonly Column<Lead>[] = [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
  { header: 'Service', render: serviceText },
  { header: 'Lead status', render: (lead) => <StatusBadge status={lead.leadStatus} /> },
  { header: 'Remarks', render: (lead) => lead.remarks || 'None' },
];

/** Bookings are tall cards, so each column shows fewer than a table does. */
const COLUMN_SIZE = 10;

export function BookingsPage() {
  const { branch, place } = useLayout();
  const { leads, updateLead } = useLeads();
  const notify = useNotify();
  const [params] = useSearchParams();
  const [confirming, setConfirming] = useState<Lead | null>(null);
  const view = params.get('view');
  const current = view === 'completed' || view === 'cancelled' ? view : 'active';

  const bookings = filterByBranch(leads, branch).filter(isBooking);
  const withStatus = (status: BookingStatus) =>
    bookings.filter((lead) => lead.bookingStatus === status);
  const completed = withStatus('Completed').sort((a, b) =>
    (b.bookingCompletedDate ?? '').localeCompare(a.bookingCompletedDate ?? ''),
  );
  const cancelled = withStatus('Cancelled').reverse();
  const activeCount = ACTIVE_BOOKINGS.reduce((sum, { status }) => sum + withStatus(status).length, 0);

  const move = (lead: Lead, patch: LeadPatch, message: string) =>
    notify(`${lead.customerName}: ${message}`, updateLead(lead, patch));

  return (
    <>
      <div className="page-title">
        <h1>Bookings</h1>
        <p>{place}</p>
      </div>
      <ViewTabs
        label="Booking lists"
        tabs={[
          { view: 'active', label: 'Active', count: activeCount },
          { view: 'completed', label: 'Completed', count: completed.length },
          { view: 'cancelled', label: 'Cancelled', count: cancelled.length },
        ]}
        current={current}
      />

      {current === 'active' && (
        <div className="board">
          {ACTIVE_BOOKINGS.map(({ status, title, next, action }) => {
            // Nearest appointment first, then those without one
            const items = withStatus(status).sort((a, b) =>
              (a.appointmentDate ?? '9999').localeCompare(b.appointmentDate ?? '9999'),
            );
            const total = items.reduce((sum, lead) => sum + bookingValue(lead), 0);
            return (
              <section key={status} className="board-column" aria-label={title}>
                <header>
                  <h2>
                    {title} <span className="count">{items.length}</span>
                  </h2>
                  <p>{formatRupees(total)}</p>
                </header>
                {items.length === 0 && <p className="empty">No bookings here.</p>}
                <Paged
                  items={items}
                  label={title}
                  size={COLUMN_SIZE}
                  param={`page-${status.toLowerCase().replace(' ', '-')}`}
                >
                  {(visible) => (
                    <ul>
                      {visible.map((lead) => (
                        <li key={lead.leadId} className="booking">
                          <div className="booking-top">
                            <CustomerCell lead={lead} />
                            <strong>{formatRupees(bookingValue(lead))}</strong>
                          </div>
                          <p>{serviceText(lead)}</p>
                          <p className="muted">{lead.artist || 'No artist chosen'}</p>
                          <p>
                            {lead.appointmentDate
                              ? `Appointment ${formatDate(lead.appointmentDate)}`
                              : 'No appointment date'}
                          </p>
                          {lead.bookingConfirmedDate && (
                            <p className="muted">Booked on {formatDate(lead.bookingConfirmedDate)}</p>
                          )}
                          <p className="muted">
                            {lead.followUpDate
                              ? `Follow-up ${formatDate(lead.followUpDate)}`
                              : 'No follow-up date'}
                          </p>
                          <div className="booking-actions">
                            {next ? (
                              <Button
                                className="button-secondary button-small"
                                aria-label={`${action}: ${lead.customerName}`}
                                onClick={() =>
                                  next === 'Confirmed'
                                    ? setConfirming(lead)
                                    : move(
                                        lead,
                                        { bookingStatus: next, leadStatus: 'Appointment Booked' },
                                        `booking is now ${next}.`,
                                      )
                                }
                              >
                                {action}
                              </Button>
                            ) : (
                              <LeadLink
                                lead={lead}
                                complete
                                section="booking"
                                className="button button-secondary button-small"
                                label={`${action}: ${lead.customerName}`}
                              >
                                {action}
                              </LeadLink>
                            )}
                            <button
                              type="button"
                              className="text-button"
                              aria-label={`Cancel booking: ${lead.customerName}`}
                              onClick={() =>
                                move(
                                  lead,
                                  {
                                    bookingStatus: 'Cancelled',
                                    leadStatus: 'Lost',
                                    followUpDate: null,
                                  },
                                  'booking cancelled and lead marked Lost.',
                                )
                              }
                            >
                              Cancel booking
                            </button>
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
      {confirming && (
        <ConfirmBookingDialog lead={confirming} onClose={() => setConfirming(null)} />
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
