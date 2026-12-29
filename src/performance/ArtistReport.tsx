import { worksOf } from '../billing/added';
import { serviceText } from '../leads/serviceText';
import { artistOf } from '../leads/workflow';
import { Metric } from '../reports/Metric';
import { ReportTable } from '../reports/ReportTable';
import { SERVICES } from '../types/lead';
import { formatDate } from '../utils/dates';
import { ImproveCard } from './ImproveCard';
import type { OwnReportProps } from './ownReport';
import { artistWork, customerRating, finishedBy } from './performance';
import { Stars } from './Stars';

/** Customers this unhappy are worth a look. */
const LOW_RATING = 3;

/** An artist's own month: their work and what customers thought of it. No money or phone numbers, as
    on the My bookings page. */
export function ArtistReport({ leads, name, month, previous, previousLabel, today }: OwnReportProps) {
  const work = artistWork(leads, name, month.period);
  const earlier = artistWork(leads, name, previous);
  const finished = finishedBy(leads, name, month.period);
  const works = worksOf(finished);
  const worksBefore = worksOf(finishedBy(leads, name, previous));
  const missed = leads.filter(
    (lead) =>
      artistOf(lead) === name &&
      lead.bookingStatus === 'Advance Received' &&
      !lead.bookingCompletedDate &&
      lead.appointmentDate !== null &&
      lead.appointmentDate < today,
  );
  const services = SERVICES.map((service) => {
    const mine = finished.filter((lead) => lead.service === service);
    return {
      service,
      now: works.filter((lead) => lead.service === service).length,
      before: worksBefore.filter((lead) => lead.service === service).length,
      rating: customerRating(mine),
    };
  });

  return (
    <>
      <dl className="stats report-stats">
        <Metric label="Work finished" now={work.works} before={earlier.works} beforeLabel={previousLabel} />
        <Metric label="Removal sets" now={work.sets} before={earlier.sets} beforeLabel={previousLabel} />
        <Metric
          label="Customer rating"
          now={work.rating}
          before={earlier.rating}
          beforeLabel={previousLabel}
          format={(value) => `${value} of 5`}
        />
      </dl>
      <ImproveCard
        month={month}
        items={[
          {
            count: missed.length,
            text: 'appointments past their day',
            advice: 'The work is not marked as finished. Tell the executive if the day has changed.',
            link: { to: '/my-bookings?view=booked', label: 'Open my bookings' },
          },
          {
            count: finished.filter(({ starRating }) => starRating !== null && starRating <= LOW_RATING).length,
            text: `customers rated ${LOW_RATING} stars or less`,
            advice: 'See them in the list below, and ask what could have been better.',
          },
          {
            count: finished.filter(({ starRating }) => starRating === null).length,
            text: 'finished works without a customer rating',
            advice: 'Ask the customer for a rating when the work is done.',
          },
        ]}
      />
      <ReportTable
        title="My work by service"
        description={month.name}
        rows={services}
        rowKey={(row) => row.service}
        columns={[
          { header: 'Service', value: (row) => row.service },
          { header: 'Finished', numeric: true, value: (row) => row.now },
          { header: previousLabel, numeric: true, value: (row) => row.before },
          {
            header: 'Customer rating',
            numeric: true,
            value: (row) => row.rating,
            format: (value) => `${value} of 5`,
          },
        ]}
      />
      <ReportTable
        title="My work report"
        description={month.name}
        paged
        rows={finished}
        rowKey={(lead) => lead.leadId}
        emptyMessage="No finished work in this month."
        columns={[
          {
            header: 'Work done',
            value: (lead) => lead.bookingCompletedDate,
            render: (lead) => (lead.bookingCompletedDate ? formatDate(lead.bookingCompletedDate) : 'Not set'),
          },
          { header: 'Customer', value: (lead) => lead.customerName },
          { header: 'Service', value: serviceText },
          {
            header: 'Customer rating',
            value: (lead) => lead.starRating,
            render: (lead) => <Stars value={lead.starRating} />,
          },
        ]}
      />
    </>
  );
}
