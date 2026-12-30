import { sourceName } from '../components/SourceLogo';
import { LeadLink } from '../leads/LeadCells';
import { reminderFor } from '../reminders/reminders';
import { Metric } from '../reports/Metric';
import { performanceColumns, performanceRows } from '../reports/outcomes';
import {
  conversionsIn,
  deliveryByExecutive,
  enquiriesIn,
  isOpenLate,
  outcomesOf,
  PLANNED_DAYS,
} from '../reports/report';
import { ReportTable } from '../reports/ReportTable';
import { SERVICES, SOURCES } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { ImproveCard } from './ImproveCard';
import { adminWork, lateCalls } from './performance';
import type { OwnReportProps } from './ownReport';

/** An executive's own month: their leads, how many they booked and how fast. */
export function ExecutiveReport({ leads, name, month, previous, previousLabel, today }: OwnReportProps) {
  const mine = leads.filter((lead) => lead.executive === name);
  const work = adminWork(mine, name, month.period);
  const earlier = adminWork(mine, name, previous);
  const now = enquiriesIn(mine, month.period);
  const before = enquiriesIn(mine, previous);
  const daysToBook = (period: typeof previous) =>
    deliveryByExecutive([name], conversionsIn(mine, period), mine, PLANNED_DAYS, today)[0]?.average ?? null;
  const waiting = mine
    .filter((lead) => isOpenLate(lead, PLANNED_DAYS, today))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <dl className="stats report-stats">
        <Metric label="New leads" now={work.leads} before={earlier.leads} beforeLabel={previousLabel} />
        <Metric label="Booked" now={work.booked} before={earlier.booked} beforeLabel={previousLabel} />
        <Metric
          label="Booked amount"
          now={work.value}
          before={earlier.value}
          beforeLabel={previousLabel}
          format={formatRupees}
        />
        <Metric
          label="Average days to book"
          now={daysToBook(month.period)}
          before={daysToBook(previous)}
          beforeLabel={previousLabel}
          format={(value) => String(Number(value.toFixed(1)))}
          lowerIsBetter
        />
        <Metric
          label="Leads lost"
          now={outcomesOf(now).lost}
          before={outcomesOf(before).lost}
          beforeLabel={previousLabel}
          lowerIsBetter
        />
      </dl>
      <ImproveCard
        month={month}
        items={[
          {
            count: lateCalls(mine, name, today),
            text: 'missed calls',
            advice: 'Call these customers first.',
            link: { to: '/follow-ups?view=overdue', label: 'Open missed calls' },
          },
          {
            count: mine.filter((lead) => reminderFor(lead, today) === 'no-follow-up-date').length,
            text: 'leads without a follow-up date',
            advice: 'Set a day for the next call, so that no one is forgotten.',
            link: { to: '/follow-ups?view=no-date', label: 'Set dates' },
          },
          {
            count: waiting.length,
            text: `leads not booked after ${PLANNED_DAYS} days`,
            advice: 'They are listed at the end of this page, longest waiting first.',
          },
        ]}
      />
      <ReportTable
        title="My leads by source"
        description={month.name}
        columns={performanceColumns('Source', previousLabel, sourceName)}
        rows={performanceRows(SOURCES, (lead) => lead.source, now, before)}
        rowKey={(row) => row.name}
      />
      <ReportTable
        title="My leads by service"
        description={month.name}
        columns={performanceColumns('Service', previousLabel)}
        rows={performanceRows(SERVICES, (lead) => lead.service, now, before)}
        rowKey={(row) => row.name}
      />
      <ReportTable
        title="My leads waiting too long"
        description={`Not booked after ${PLANNED_DAYS} days, as it stands today`}
        paged
        rows={waiting}
        rowKey={(lead) => lead.leadId}
        emptyMessage="No lead is waiting too long."
        columns={[
          {
            header: 'Customer',
            value: (lead) => lead.customerName,
            render: (lead) => (
              <LeadLink lead={lead} page="view">
                {lead.customerName}
              </LeadLink>
            ),
          },
          { header: 'Lead ID', value: (lead) => lead.leadId },
          { header: 'Service', value: (lead) => lead.service },
          { header: 'Lead status', value: (lead) => lead.leadStatus },
          { header: 'Lead date', value: (lead) => lead.date, render: (lead) => formatDate(lead.date) },
          { header: 'Days waiting', numeric: true, value: (lead) => daysBetween(lead.date, today) },
        ]}
      />
    </>
  );
}
