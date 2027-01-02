import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { addedNumbers } from '../billing/added';
import { billTotals } from '../billing/bill';
import { BookAgainLink } from '../clients/BookAgainLink';
import { clientTypeOf, personOf, visitDates } from '../clients/people';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { sourceName } from '../components/SourceLogo';
import { StatusBadge } from '../components/StatusBadge';
import { useSignedInUser } from '../auth/AuthContext';
import { useNotify } from '../layout/NoticeContext';
import { appointmentText } from '../calendar/appointments';
import { BookAppointmentDialog } from '../leads/BookAppointmentDialog';
import { WhatHappened, whenText } from '../leads/CallRecord';
import { LeadLink, serviceText, StatusCell } from '../leads/LeadCells';
import { LeadProgress } from '../leads/LeadProgress';
import { LeadRoute, useBackPath } from '../leads/LeadRoute';
import { useLeads } from '../leads/LeadsContext';
import { FollowUpDates } from '../leads/FollowUpDates';
import { followUpDatesOf, isBooked, missingForClient } from '../leads/workflow';
import { NextStepText } from '../reminders/NextStep';
import { AddSetDialog } from '../removals/AddSetDialog';
import { isRemoval, openSets, removeLastSitting, type RemovalLead } from '../removals/sittings';
import { WorkItemsCard } from '../stock/WorkItemsCard';
import type { IsoDate, Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { formatRupees } from '../utils/money';

export function LeadViewPage() {
  return <LeadRoute>{(lead) => <LeadView key={lead.leadId} lead={lead} />}</LeadRoute>;
}

const dateText = (date: IsoDate | null) => date && formatDate(date);

interface FactsProps {
  rows: readonly (readonly [string, ReactNode])[];
  /** Names the details nobody has filled in, in one line below. */
  askFor?: boolean;
}

/** Only what is known. Empty details get no row of their own. */
function Facts({ rows, askFor = false }: FactsProps) {
  const empty = rows.filter(([, value]) => !value).map(([label]) => label);
  return (
    <>
      <dl className="facts">
        {rows.map(
          ([label, value], index) =>
            value && (
              <div key={`${label} ${index}`}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {askFor && empty.length > 0 && <p className="facts-empty">Not filled in: {empty.join(', ')}</p>}
    </>
  );
}

function LeadView({ lead }: { lead: Lead }) {
  const { leads, updateLead } = useLeads();
  const notify = useNotify();
  const me = useSignedInUser();
  const back = useBackPath('/leads');
  const person = personOf(filterByBranch(leads, me.branch), lead);
  const visits = visitDates(person.leads);
  const missing = missingForClient(lead);
  const [booking, setBooking] = useState(false);
  const details = lead.tattooDetails;
  const totals = lead.bill && billTotals(lead.bill);
  const booked = lead.bookingStatus === 'Advance Received' && !lead.bookingCompletedDate;

  // The advance starts the bill, so before it there is only the advance to take
  const hasBill = lead.bill !== null || isBooked(lead.bookingStatus);

  const cancel = () =>
    notify(
      `${lead.customerName}: booking cancelled and lead marked Lost. The advance stays on the bill, so remove it there if you gave it back.`,
      updateLead(lead, { bookingStatus: 'Cancelled', followUpDate: null }),
    );

  return (
    <>
      <div className="page-title page-title-actions">
        <div>
          <h1>{lead.customerName}</h1>
          <p>
            {lead.leadId}, {serviceText(lead)}. <Link to={back}>Back</Link>
          </p>
          <NextStepText lead={lead} />
        </div>
        <div className="title-buttons">
          {booked && (
            <button type="button" className="text-button" onClick={cancel}>
              Cancel booking
            </button>
          )}
          {lead.bookingStatus === 'Pending' && lead.leadStatus !== 'Lost' && (
            <Button className="button-secondary" onClick={() => setBooking(true)}>
              Take advance
            </Button>
          )}
          {booked && (
            <LeadLink lead={lead} complete section="booking" from={back} className="button button-secondary">
              Complete
            </LeadLink>
          )}
          {lead.bookingStatus === 'Completed' && (
            <BookAgainLink lead={lead} className="button button-secondary">
              Book again
            </BookAgainLink>
          )}
          {hasBill && (
            <LeadLink lead={lead} page="bill" className="button button-secondary">
              Bill
            </LeadLink>
          )}
          <LeadLink lead={lead} className="button">
            Edit
          </LeadLink>
        </div>
      </div>

      <LeadProgress lead={lead} />

      {booking && <BookAppointmentDialog lead={lead} onClose={() => setBooking(false)} />}

      <div className="charts">
        <Card title="Customer">
          <Facts
            askFor
            rows={[
              ['Client type', clientTypeOf(leads, lead)],
              ['Mobile', lead.mobile],
              ['WhatsApp', lead.whatsapp],
              ['City', lead.city],
              ['Aadhaar', lead.aadhaarNumber && `•••• •••• ${lead.aadhaarNumber.slice(-4)}`],
              ['Occupation', lead.occupation],
              ['Branch', lead.branch],
              ['Executive', lead.executive],
            ]}
          />
        </Card>
        <Card title="Enquiry">
          <Facts
            askFor
            rows={[
              ['Status', <StatusCell lead={lead} />],
              ['Enquiry date', formatDate(lead.date)],
              ['Source', sourceName(lead.source)],
              ...(lead.directVisit ? ([['Visit', 'Came directly to the studio']] as const) : []),
              ...(lead.service === 'Tattoo'
                ? ([
                    ['Tattoo size', details?.size],
                    ['Body placement', details?.bodyPlacement],
                  ] as const)
                : []),
              ...(lead.directVisit
                ? []
                : ([
                    ['Budget', formatRupees(lead.budget)],
                  ] as const)),
              ...(lead.preferredDate
                ? ([['Preferred date', formatDate(lead.preferredDate)]] as const)
                : []),
              ['Follow-up dates', followUpDatesOf(lead).length > 0 && <FollowUpDates lead={lead} />],
              ['Remarks', lead.remarks && <span className="pre-line">{lead.remarks}</span>],
            ]}
          />
        </Card>
        <Card title="Booking">
          <Facts
            rows={[
              ['Booking status', <StatusBadge status={lead.bookingStatus} />],
              ['Artist', details?.artist || lead.artist],
              ['Booked on', dateText(lead.bookingConfirmedDate)],
              ['Appointment', appointmentText(lead) || (booked && 'Day not fixed')],
              ['Completed', dateText(lead.bookingCompletedDate)],
              ['Rating', lead.starRating && `${lead.starRating} of 5`],
              ...(lead.bookingCompletedDate
                ? ([
                    [
                      `${lead.service} number`,
                      lead.actualId ?? 'Given when fully paid',
                    ],
                    ...addedNumbers(lead).map(
                      ({ service, actualId }) =>
                        [
                          `Added ${service.toLowerCase()} number`,
                          actualId ?? 'Given when fully paid',
                        ] as const,
                    ),
                  ] as const)
                : []),
              ...(details?.tattooType || details?.designDescription
                ? ([
                    [
                      'Tattoo',
                      [details.tattooType, details.designDescription]
                        .filter(Boolean)
                        .join(', '),
                    ],
                  ] as const)
                : []),
            ]}
          />
        </Card>
        <Card title="Bill and client status">
          <Facts
            rows={[
              ['Bill total', totals ? formatRupees(totals.total) : 'Starts with the advance'],
              ['Paid', totals && formatRupees(totals.paid)],
              ['Balance', totals && formatRupees(totals.balance)],
              ['Post', lead.postStatus ?? 'Not asked yet'],
              [
                'Shared with client',
                lead.postStatus === "Don't Post" ? 'Not needed' : lead.clientPostShared ? 'Yes' : 'No',
              ],
              [
                'Uploaded',
                lead.postStatus === "Don't Post" ? 'Not needed' : lead.postUploaded ? 'Yes' : 'No',
              ],
              ['In Customers', missing.length === 0 ? 'Yes' : `Still to do: ${missing.join(', ')}`],
            ]}
          />
        </Card>
      </div>

      {isRemoval(lead) && <SetsCard lead={lead} />}
      <WorkItemsCard lead={lead} />

      <Card title="Call record" description="Saved by the system. Nobody can edit it">
        {lead.callLog?.length ? (
          <ul className="day-list">
            {[...lead.callLog].reverse().map((record) => (
              <li key={record.at}>
                <WhatHappened record={record} />
                <p className="muted">
                  {whenText(record)}
                  {record.by && `, ${record.by}`}
                  {record.due && `. Was due ${formatDate(record.due)}`}
                  {record.next && `. Next ${formatDate(record.next)}`}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No calls logged yet.</p>
        )}
      </Card>

      <Card
        title="Visits by this customer"
        description={`${visits.length} ${visits.length === 1 ? 'visit' : 'visits'}`}
      >
        <p>{visits.length > 0 ? visits.map(formatDate).join(' · ') : 'No finished work yet.'}</p>
        {person.leads.length > 1 && (
          <ul className="visit-leads">
            {person.leads.map((item) => (
              <li key={item.leadId}>
                <LeadLink lead={item} page="view">
                  {item.leadId}
                </LeadLink>{' '}
                {serviceText(item)}, {item.leadStatus}
                {item.leadId === lead.leadId && ' (this one)'}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function SetsCard({ lead }: { lead: RemovalLead }) {
  const { replaceLead } = useLeads();
  const notify = useNotify();
  const [adding, setAdding] = useState(false);
  const last = lead.sittings.at(-1);
  const [next] = openSets(lead);

  return (
    <Card title="Removal sets" description={`${lead.sittings.length} done`}>
      {last ? (
        <ul className="visit-leads">
          {lead.sittings.map(({ set, date, artist }) => (
            <li key={set}>
              <strong>{set}</strong> {formatDate(date)}
              {artist && `, ${artist}`}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No set done yet.</p>
      )}
      <div className="booking-actions">
        {lead.bookingStatus === 'Pending' && (
          <p className="muted">Take the advance before the first set.</p>
        )}
        {next && (lead.bookingStatus === 'Advance Received' || lead.bookingStatus === 'Completed') && (
          <Button className="button-secondary button-small" onClick={() => setAdding(true)}>
            Add {next}
          </Button>
        )}
        {last && (
          <button
            type="button"
            className="text-button"
            onClick={() =>
              notify(
                `${last.set} removed. If it had a price, take that off the bill too.`,
                replaceLead(removeLastSitting(lead)),
              )
            }
          >
            Remove {last.set}
          </button>
        )}
      </div>
      {adding && <AddSetDialog lead={lead} onClose={() => setAdding(false)} />}
    </Card>
  );
}
