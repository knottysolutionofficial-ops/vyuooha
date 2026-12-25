import { TextField } from '../components/TextField';
import { LeadLink } from '../leads/LeadCells';
import { BRANCHES, LEAD_STATUSES, SERVICES, SOURCES, type IsoDate, type Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { MatrixTable, ReportTable, type ReportColumn } from './ReportTable';
import {
  actualAmount,
  changePercent,
  conversionsIn,
  count,
  deliveryByExecutive,
  deliveryDays,
  enquiriesIn,
  outcomesOf,
  quotedAmount,
  speedOf,
  SPEEDS,
  worksIn,
  type Delivery,
  type Outcomes,
  type Period,
} from './report';

export interface ReportProps {
  leads: readonly Lead[];
  executives: readonly string[];
  period: Period;
  previous: Period;
  /** "Last month", or "Earlier" for longer periods */
  previousLabel: string;
  today: IsoDate;
}

const percent = (value: number) => `${Number(value.toFixed(1))}%`;
const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
const days = (value: number) => `${Number(value.toFixed(1))}`;
const executiveOf = (lead: Lead) => lead.executive;
const serviceOf = (lead: Lead) => lead.service;
const sourceOf = (lead: Lead) => lead.source;

interface MetricProps {
  label: string;
  now: number;
  before: number;
  beforeLabel: string;
  format?: (value: number) => string;
  /** For figures where less is better, such as lost leads. */
  lowerIsBetter?: boolean;
}

function Metric({ label, now, before, beforeLabel, format = String, lowerIsBetter }: MetricProps) {
  const change = changePercent(now, before);
  const better = lowerIsBetter ? now < before : now > before;
  const tone = now === before ? 'muted' : better ? 'better' : 'worse';
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd className="stat-value">{format(now)}</dd>
      <dd className="stat-hint">
        {beforeLabel} {format(before)}
        {change !== null && change !== 0 && (
          <span className={tone}>
            {' '}
            {change > 0 ? '▲' : '▼'} {percent(Math.abs(change))}
          </span>
        )}
      </dd>
    </div>
  );
}

interface PerformanceRow {
  name: string;
  now: Outcomes;
  before: Outcomes;
}

function performanceColumns(header: string, before: string): ReportColumn<PerformanceRow>[] {
  return [
    { header, value: (row) => row.name },
    { header: 'Leads', numeric: true, value: (row) => row.now.total },
    { header: before, numeric: true, value: (row) => row.before.total },
    {
      header: 'Change',
      numeric: true,
      value: (row) => row.now.total - row.before.total,
      format: signed,
    },
    {
      header: 'Change %',
      numeric: true,
      value: (row) => changePercent(row.now.total, row.before.total),
      format: percent,
    },
    { header: 'Completed', numeric: true, value: (row) => row.now.completed },
    { header: 'Pending', numeric: true, value: (row) => row.now.pending },
    { header: 'Cancelled', numeric: true, value: (row) => row.now.cancelled },
    { header: 'Lost', numeric: true, value: (row) => row.now.lost },
    {
      header: 'Completion rate',
      numeric: true,
      value: (row) => (row.now.total === 0 ? null : (row.now.completed / row.now.total) * 100),
      format: percent,
    },
  ];
}

export function OverallReport(props: ReportProps) {
  const { leads, executives, period, previous, previousLabel } = props;
  const now = enquiriesIn(leads, period);
  const before = enquiriesIn(leads, previous);
  const totals = outcomesOf(now);
  const earlier = outcomesOf(before);

  const rowsFor = (names: readonly string[], nameOf: (lead: Lead) => string): PerformanceRow[] =>
    names.map((name) => ({
      name,
      now: outcomesOf(now.filter((lead) => nameOf(lead) === name)),
      before: outcomesOf(before.filter((lead) => nameOf(lead) === name)),
    }));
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
        Counts leads by enquiry date. Pending includes Advance Received and Confirmed.
      </p>
      <ReportTable
        title="Service performance"
        columns={performanceColumns('Service', previousLabel)}
        rows={rowsFor(SERVICES, serviceOf)}
        rowKey={(row) => row.name}
      />
      <ReportTable
        title="Executive performance"
        columns={performanceColumns('Executive', previousLabel)}
        rows={rowsFor(executives, executiveOf)}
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

export function WorkReport({ leads, period, previous, previousLabel, today }: ReportProps) {
  const works = worksIn(leads, period);
  const before = worksIn(leads, previous);
  const averageOf = (list: readonly Lead[]) =>
    list.length === 0 ? 0 : Math.round(actualAmount(list) / list.length);
  const branches = BRANCHES.filter((branch) => leads.some((lead) => lead.branch === branch));
  const artistOf = (lead: Lead) => lead.tattooDetails?.artist || lead.artist || 'Not set';

  const artists = [...new Set(works.map((lead) => `${lead.branch}|${artistOf(lead)}`))]
    .map((key) => {
      const [branch = '', artist = ''] = key.split('|');
      const mine = works.filter((lead) => lead.branch === branch && artistOf(lead) === artist);
      return { branch, artist, works: mine.length, amount: actualAmount(mine) };
    })
    .sort((a, b) => b.amount - a.amount);

  /** The date it went out, once that day has come. */
  const postedOn = (lead: Lead) =>
    lead.igFbPostDate && lead.igFbPostDate <= today ? lead.igFbPostDate : null;
  const branchOf = (lead: Lead) => lead.branch;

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
      <p className="muted report-note">Counts work by completed date, using the actual amount.</p>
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
          columnOf={branchOf}
          measure={actualAmount}
          format={formatRupees}
          current={works}
        />
      </div>
      <MatrixTable
        title="Amount by source and service"
        rowHeader="Source"
        rowNames={SOURCES}
        columnNames={SERVICES}
        rowOf={sourceOf}
        columnOf={serviceOf}
        measure={actualAmount}
        format={formatRupees}
        current={works}
      />
      <ReportTable
        title="Completed works"
        paged
        description={`${works.length} works`}
        rows={works}
        rowKey={(lead) => lead.leadId}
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
          { header: 'Source', value: sourceOf },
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
            value: (lead) => postedOn(lead) ?? 'Not posted',
            render: (lead) => {
              const date = postedOn(lead);
              return date ? formatDate(date) : 'Not posted';
            },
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
          label="Value of completed leads"
          now={quotedAmount(now.filter((lead) => lead.leadStatus === 'Completed'))}
          before={quotedAmount(before.filter((lead) => lead.leadStatus === 'Completed'))}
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
          format={formatRupees}
          current={now}
          previous={{ label: previousLabel, leads: before }}
        />
      ))}
    </>
  );
}

interface DeliveryReportProps extends ReportProps {
  target: number;
  onTargetChange: (days: number) => void;
}

export function DeliveryReport(props: DeliveryReportProps) {
  const { leads, executives, period, previous, previousLabel, today, target } = props;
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
          label="Target days"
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
          Days from the enquiry to the confirmed booking, for bookings confirmed in this period. On
          time means within the target. Cancelled bookings are left out.
        </p>
      </div>
      <ReportTable<Delivery>
        title="Delivery by executive"
        description="Best on-time share first"
        rows={rows}
        rowKey={(row) => row.executive}
        columns={[
          { header: 'Executive', value: (row) => row.executive },
          { header: 'Converted', numeric: true, value: (row) => row.converted },
          { header: 'On time', numeric: true, value: (row) => row.onTimePercent, format: percent },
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
          { header: 'Open past target', numeric: true, value: (row) => row.openLate },
        ]}
      />
      <p className="muted report-note">
        Booking value is the actual budget, or the first budget while that is not entered. Open past target counts leads not yet confirmed or lost that have waited longer than
        the target. They do not lower the on-time share until they are confirmed, so read both.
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
            header: 'Confirmed',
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
