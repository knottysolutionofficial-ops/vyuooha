import { worksOf } from '../billing/added';
import { Card } from '../components/Card';
import { CategoryBarChart } from '../components/CategoryBarChart';
import { MonthChart } from '../components/MonthChart';
import { sourceName } from '../components/SourceLogo';
import { TextField } from '../components/TextField';
import { LeadLink } from '../leads/LeadCells';
import { BRANCHES, LEAD_STATUSES, SERVICES, SOURCES, type IsoDate, type Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { countBy } from '../utils/leads';
import { formatRupees } from '../utils/money';
import { Metric } from './Metric';
import { percent, performanceColumns, performanceRows } from './outcomes';
import { MatrixTable, ReportTable } from './ReportTable';
import {
  actualAmount,
  chartSteps,
  conversionsIn,
  count,
  deliveryByExecutive,
  deliveryDays,
  enquiriesIn,
  outcomesOf,
  quotedAmount,
  rankOf,
  speedOf,
  SPEEDS,
  workDeliveries,
  worksIn,
  type Delivery,
  type DeliveryStatus,
  type Outcomes,
  type Period,
  type WorkDelivery,
} from './report';

export interface ReportProps {
  leads: readonly Lead[];
  executives: readonly string[];
  period: Period;
  previous: Period;
  /** "Last month", "Month before" for a past month, or "Earlier" for longer periods */
  previousLabel: string;
  today: IsoDate;
}

const days = (value: number) => `${Number(value.toFixed(1))}`;
const executiveOf = (lead: Lead) => lead.executive;
const serviceOf = (lead: Lead) => lead.service;
const sourceOf = (lead: Lead) => lead.source;
const branchOf = (lead: Lead) => lead.branch;
const artistOf = (lead: Lead) => lead.tattooDetails?.artist || lead.artist || 'Not set';
const branchesOf = (leads: readonly Lead[]) =>
  BRANCHES.filter((branch) => leads.some((lead) => lead.branch === branch));

export function OverallReport(props: ReportProps) {
  const { leads, executives, period, previous, previousLabel } = props;
  const now = enquiriesIn(leads, period);
  const before = enquiriesIn(leads, previous);
  const totals = outcomesOf(now);
  const earlier = outcomesOf(before);

  const rowsFor = (names: readonly string[], nameOf: (lead: Lead) => string) =>
    performanceRows(names, nameOf, now, before);
  const executiveRows = rowsFor(executives, executiveOf).sort(
    (a, b) => b.now.completed - a.now.completed || b.now.total - a.now.total,
  );
  const completed = executiveRows.map((row) => row.now.completed);
  const metric = (label: string, key: keyof Outcomes, lowerIsBetter = false) => (
    <Metric
      label={label}
      now={totals[key]}
      before={earlier[key]}
      beforeLabel={previousLabel}
      lowerIsBetter={lowerIsBetter}
    />
  );

  return (
    <>
      <dl className="stats report-stats">
        {metric('Total leads', 'total')}
        {metric('Booking completed', 'completed')}
        {metric('Booking pending', 'pending', true)}
        {metric('Booking cancelled', 'cancelled', true)}
        {metric('Lead lost', 'lost', true)}
      </dl>
      <p className="muted report-note">
        Counts leads by enquiry date. Completed means paid in full. Pending includes
        booked appointments.
      </p>
      <ReportTable
        title="Service performance"
        columns={performanceColumns('Service', previousLabel)}
        rows={rowsFor(SERVICES, serviceOf)}
        rowKey={(row) => row.name}
      />
      <ReportTable
        title="Executive performance"
        description="Ranked by completed bookings"
        columns={[
          { header: 'Rank', value: (row) => rankOf(row.now.completed, completed) },
          ...performanceColumns('Executive', previousLabel),
        ]}
        rows={executiveRows}
        rowKey={(row) => row.name}
      />
      <MatrixTable
        title="Leads by executive and service"
        rowHeader="Executive"
        rowNames={executives}
        columnNames={SERVICES}
        rowOf={executiveOf}
        columnOf={serviceOf}
        measure={count}
        current={now}
      />
      <MatrixTable
        title="Leads by executive and status"
        rowHeader="Executive"
        rowNames={executives}
        columnNames={LEAD_STATUSES}
        rowOf={executiveOf}
        columnOf={(lead) => lead.leadStatus}
        measure={count}
        current={now}
      />
    </>
  );
}

export function WorkReport({ leads, period, previous, previousLabel }: ReportProps) {
  // A service added on a bill is a work of its own
  const works = worksOf(worksIn(leads, period));
  const before = worksOf(worksIn(leads, previous));
  const averageOf = (list: readonly Lead[]) =>
    list.length === 0 ? 0 : Math.round(actualAmount(list) / list.length);
  const branches = branchesOf(leads);

  const artists = [...new Set(works.map((lead) => `${lead.branch}|${artistOf(lead)}`))]
    .map((key) => {
      const [branch = '', artist = ''] = key.split('|');
      const mine = works.filter((lead) => lead.branch === branch && artistOf(lead) === artist);
      return { branch, artist, works: mine.length, amount: actualAmount(mine) };
    })
    .sort((a, b) => b.amount - a.amount);

  const postedOn = (lead: Lead) =>
    lead.postUploaded ? (lead.igFbPostDate ?? 'Posted') : 'Not posted';

  return (
    <>
      <dl className="stats report-stats">
        <Metric
          label="Total works"
          now={works.length}
          before={before.length}
          beforeLabel={previousLabel}
        />
        <Metric
          label="Total actual amount"
          now={actualAmount(works)}
          before={actualAmount(before)}
          beforeLabel={previousLabel}
          format={formatRupees}
        />
        <Metric
          label="Average per work"
          now={averageOf(works)}
          before={averageOf(before)}
          beforeLabel={previousLabel}
          format={formatRupees}
        />
      </dl>
      <p className="muted report-note">Counts work by completed date, using the actual amount. A service
        added on a bill counts as its own work.
      </p>
      <ReportTable
        title="Completed works"
        paged
        description={`${works.length} works`}
        rows={works}
        rowKey={(lead) => `${lead.leadId} ${lead.service} ${lead.actualId}`}
        columns={[
          {
            header: 'Completed',
            value: (lead) => lead.bookingCompletedDate,
            render: (lead) => formatDate(lead.bookingCompletedDate ?? lead.lastUpdated),
          },
          {
            header: 'Lead ID',
            value: (lead) => lead.leadId,
            render: (lead) => <LeadLink lead={lead}>{lead.leadId}</LeadLink>,
          },
          { header: 'Source', value: sourceOf, render: (lead) => sourceName(lead.source) },
          { header: 'Service', value: serviceOf },
          { header: 'Artist', value: artistOf },
          { header: 'Executive', value: executiveOf },
          {
            header: 'Actual amount',
            numeric: true,
            value: (lead) => lead.actualBudget,
            format: formatRupees,
          },
          { header: 'Face', value: (lead) => lead.postStatus },
          {
            header: 'Posted',
            value: postedOn,
            render: (lead) => {
              const { postUploaded, igFbPostDate } = lead;
              return postUploaded && igFbPostDate ? formatDate(igFbPostDate) : postedOn(lead);
            },
          },
        ]}
      />
      <div className="charts report-pair">
        <MatrixTable
          title="Amount by service"
          rowHeader="Service"
          rowNames={SERVICES}
          columnNames={branches}
          rowOf={serviceOf}
          columnOf={branchOf}
          measure={actualAmount}
          format={formatRupees}
          current={works}
        />
        <MatrixTable
          title="Amount by source"
          rowHeader="Source"
          rowNames={SOURCES}
          columnNames={branches}
          rowOf={sourceOf}
          showName={sourceName}
          columnOf={branchOf}
          measure={actualAmount}
          format={formatRupees}
          current={works}
        />
      </div>
      {branches.map((branch) => (
        <MatrixTable
          key={branch}
          title={`${branch}: amount by source and service`}
          rowHeader="Source"
          rowNames={SOURCES}
          columnNames={SERVICES}
          rowOf={sourceOf}
          showName={sourceName}
          columnOf={serviceOf}
          measure={actualAmount}
          format={formatRupees}
          current={works.filter((lead) => lead.branch === branch)}
        />
      ))}
      <ReportTable
        title="Artists"
        rows={artists}
        rowKey={(row) => `${row.branch} ${row.artist}`}
        columns={[
          { header: 'Artist', value: (row) => row.artist },
          { header: 'Branch', value: (row) => row.branch },
          { header: 'Total works', numeric: true, value: (row) => row.works },
          {
            header: 'Actual amount',
            numeric: true,
            value: (row) => row.amount,
            format: formatRupees,
          },
        ]}
      />
    </>
  );
}

/** The month at a glance: how many works, on which days, of which service and by whom. */
export function WorkDashboard({ leads, period, previous, previousLabel }: ReportProps) {
  const works = worksOf(worksIn(leads, period));
  const before = worksOf(worksIn(leads, previous));
  const steps = chartSteps(period);
  const daily = steps.every((step) => step.period.from === step.period.to);
  const missing = works.filter((lead) => artistOf(lead) === 'Not set');
  const artists = [...new Set(works.map(artistOf))].filter((name) => name !== 'Not set');
  const ranking = countBy(works, artists, artistOf).sort((a, b) => b.count - a.count);
  const title = daily ? 'Completed works by day' : 'Completed works by month';

  return (
    <>
      <dl className="stats report-stats six">
        <Metric
          label="All works"
          now={works.length}
          before={before.length}
          beforeLabel={previousLabel}
        />
        {SERVICES.map((service) => (
          <Metric
            key={service}
            label={service}
            now={works.filter((lead) => lead.service === service).length}
            before={before.filter((lead) => lead.service === service).length}
            beforeLabel={previousLabel}
          />
        ))}
      </dl>
      <Card title={title}>
        <MonthChart
          label={title}
          step={daily ? 'Day' : 'Month'}
          months={steps}
          series={[
            {
              name: 'Completed works',
              color: 'var(--color-chart)',
              values: steps.map((step) => worksOf(worksIn(leads, step.period)).length),
            },
          ]}
        />
      </Card>
      {works.length > 0 && (
        <div className="charts">
          <Card title="Share by service">
            <CategoryBarChart
              label="Share by service"
              name="Completed works"
              format={(value) => `${value} (${percent((value / works.length) * 100)})`}
              data={countBy(works, SERVICES, serviceOf)}
            />
          </Card>
          <Card title="Artist ranking" description="By completed works">
            {ranking.length > 0 ? (
              <CategoryBarChart label="Artist ranking" name="Completed works" data={ranking} />
            ) : (
              <p className="empty">No artist is set on these works.</p>
            )}
          </Card>
        </div>
      )}
      <MatrixTable
        title="Works by service"
        rowHeader="Service"
        rowNames={SERVICES}
        columnNames={branchesOf(leads)}
        rowOf={serviceOf}
        columnOf={branchOf}
        measure={count}
        current={works}
      />
      <ReportTable
        title="Completed works missing an artist"
        description={`${missing.length} to fill in`}
        rows={missing}
        rowKey={(lead) => `${lead.leadId} ${lead.service} ${lead.actualId}`}
        emptyMessage="Every completed work has its artist."
        columns={[
          {
            header: 'Lead ID',
            value: (lead) => lead.leadId,
            render: (lead) => <LeadLink lead={lead}>{lead.leadId}</LeadLink>,
          },
          { header: 'Customer', value: (lead) => lead.customerName },
          { header: 'Service', value: serviceOf },
          { header: 'Executive', value: executiveOf },
          {
            header: 'Completed',
            value: (lead) => lead.bookingCompletedDate,
            render: (lead) => formatDate(lead.bookingCompletedDate ?? lead.lastUpdated),
          },
        ]}
      />
    </>
  );
}

export function AmountReport(props: ReportProps) {
  const { leads, executives, period, previous, previousLabel } = props;
  const now = enquiriesIn(leads, period);
  const before = enquiriesIn(leads, previous);
  const splits = [
    { title: 'Enquiry value by source', columnNames: SOURCES, columnOf: sourceOf },
    {
      title: 'Enquiry value by lead status',
      columnNames: LEAD_STATUSES,
      columnOf: (lead: Lead) => lead.leadStatus,
    },
    { title: 'Enquiry value by service', columnNames: SERVICES, columnOf: serviceOf },
  ];

  return (
    <>
      <dl className="stats report-stats">
        <Metric
          label="Total enquiry value"
          now={quotedAmount(now)}
          before={quotedAmount(before)}
          beforeLabel={previousLabel}
          format={formatRupees}
        />
        <Metric
          label="Value of completed work"
          now={quotedAmount(now.filter((lead) => lead.bookingStatus === 'Completed'))}
          before={quotedAmount(before.filter((lead) => lead.bookingStatus === 'Completed'))}
          beforeLabel={previousLabel}
          format={formatRupees}
        />
      </dl>
      <p className="muted report-note">
        Adds up the quoted budget by enquiry date. The money actually received is on the Work tab.
      </p>
      {splits.map((split) => (
        <MatrixTable
          key={split.title}
          {...split}
          rowHeader="Executive"
          rowNames={executives}
          rowOf={executiveOf}
          measure={quotedAmount}
          showName={sourceName}
          format={formatRupees}
          current={now}
          previous={{ label: previousLabel, leads: before }}
        />
      ))}
    </>
  );
}

const STATUS_BADGE: Record<DeliveryStatus, string> = {
  'On time': 'badge-good',
  Delayed: 'badge-bad',
  Pending: 'badge-warm',
};

interface DeliveryReportProps extends ReportProps {
  target: number;
  onTargetChange: (days: number) => void;
}

export function DeliveryReport(props: DeliveryReportProps) {
  const { leads, executives, period, previous, previousLabel, today, target } = props;
  const deliveries = workDeliveries(leads, period, target, today);
  const deliveriesBefore = workDeliveries(leads, previous, target, today);
  const statusMetric = (status: DeliveryStatus, lowerIsBetter = false) => (
    <Metric
      label={status}
      now={deliveries.filter((item) => item.status === status).length}
      before={deliveriesBefore.filter((item) => item.status === status).length}
      beforeLabel={previousLabel}
      lowerIsBetter={lowerIsBetter}
    />
  );
  const conversions = conversionsIn(leads, period);
  const rows = deliveryByExecutive(executives, conversions, leads, target, today);
  const earlier = deliveryByExecutive(executives, conversionsIn(leads, previous), leads, target, today);
  const slowestFirst = [...conversions].sort(
    (a, b) => (deliveryDays(b) ?? 0) - (deliveryDays(a) ?? 0),
  );

  return (
    <>
      <div className="target">
        <TextField
          label="Planned days"
          type="number"
          min={0}
          max={90}
          value={target}
          onChange={(event) => {
            const value = Number(event.target.value);
            if (Number.isInteger(value) && value >= 0 && value <= 90) props.onTargetChange(value);
          }}
        />
        <p className="muted">
          Due date is the lead date plus the planned days. On time means the work was completed by
          then. Lost and cancelled leads are left out.
        </p>
      </div>
      <dl className="stats report-stats">
        {statusMetric('On time')}
        {statusMetric('Delayed', true)}
        {statusMetric('Pending', true)}
      </dl>
      <ReportTable<WorkDelivery>
        title="OTD delivery"
        description={`${deliveries.length} leads`}
        paged
        rows={deliveries}
        rowKey={({ lead }) => lead.leadId}
        columns={[
          {
            header: 'Lead ID',
            value: ({ lead }) => lead.leadId,
            render: ({ lead }) => <LeadLink lead={lead}>{lead.leadId}</LeadLink>,
          },
          { header: 'Customer', value: ({ lead }) => lead.customerName },
          {
            header: 'Lead date',
            value: ({ lead }) => lead.date,
            render: ({ lead }) => formatDate(lead.date),
          },
          { header: 'Due date', value: ({ due }) => due, render: ({ due }) => formatDate(due) },
          {
            header: 'Completed',
            value: ({ lead }) => lead.bookingCompletedDate,
            render: ({ lead }) =>
              lead.bookingCompletedDate ? formatDate(lead.bookingCompletedDate) : '–',
          },
          {
            header: 'Delivery status',
            value: ({ status }) => status,
            render: ({ status }) => <span className={`badge ${STATUS_BADGE[status]}`}>{status}</span>,
          },
          { header: 'Delay days', numeric: true, value: ({ delay }) => delay },
          { header: 'Artist', value: ({ lead }) => artistOf(lead) },
          { header: 'Executive', value: ({ lead }) => executiveOf(lead) },
          { header: 'Post status', value: ({ lead }) => lead.postStatus },
        ]}
      />
      <p className="muted report-note">
        For pending work, delay days are the days past the due date so far.
      </p>
      <ReportTable<Delivery>
        title="Days to convert by executive"
        description="From the lead date to the advance"
        rows={rows}
        rowKey={(row) => row.executive}
        columns={[
          { header: 'Executive', value: (row) => row.executive },
          { header: 'Converted', numeric: true, value: (row) => row.converted },
          { header: 'Within planned days', numeric: true, value: (row) => row.onTimePercent, format: percent },
          { header: 'Average days', numeric: true, value: (row) => row.average, format: days },
          {
            header: `${previousLabel} average`,
            numeric: true,
            value: (row) =>
              earlier.find((item) => item.executive === row.executive)?.average ?? null,
            format: days,
          },
          { header: 'Fastest', numeric: true, value: (row) => row.fastest },
          { header: 'Slowest', numeric: true, value: (row) => row.slowest },
          {
            header: 'Booking value',
            numeric: true,
            value: (row) => row.value,
            format: formatRupees,
          },
          { header: 'Open past planned days', numeric: true, value: (row) => row.openLate },
        ]}
      />
      <p className="muted report-note">
        Counts advances paid in this period. Booking value is the actual budget, or the first budget
        while that is not entered. Open past planned days counts leads not yet booked or lost that
        have waited longer. They do not lower the share until they are booked, so read both.
      </p>
      <MatrixTable
        title="How fast leads were converted"
        rowHeader="Executive"
        rowNames={executives}
        columnNames={SPEEDS.map((speed) => speed.label)}
        rowOf={executiveOf}
        columnOf={speedOf}
        measure={count}
        current={conversions}
      />
      <ReportTable
        title="Converted leads"
        paged
        description="Slowest first"
        rows={slowestFirst}
        rowKey={(lead) => lead.leadId}
        columns={[
          {
            header: 'Lead ID',
            value: (lead) => lead.leadId,
            render: (lead) => <LeadLink lead={lead}>{lead.leadId}</LeadLink>,
          },
          { header: 'Customer', value: (lead) => lead.customerName },
          { header: 'Executive', value: executiveOf },
          { header: 'Service', value: serviceOf },
          { header: 'Enquiry', value: (lead) => lead.date, render: (lead) => formatDate(lead.date) },
          {
            header: 'Advance paid',
            value: (lead) => lead.bookingConfirmedDate,
            render: (lead) => formatDate(lead.bookingConfirmedDate ?? lead.date),
          },
          { header: 'Days', numeric: true, value: deliveryDays },
          {
            header: 'Result',
            value: (lead) => ((deliveryDays(lead) ?? Infinity) <= target ? 'On time' : 'Late'),
            render: (lead) =>
              (deliveryDays(lead) ?? Infinity) <= target ? (
                <span className="badge badge-good">On time</span>
              ) : (
                <span className="badge badge-bad">Late</span>
              ),
          },
        ]}
      />
    </>
  );
}
