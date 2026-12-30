import { PeriodPicker } from '../reports/PeriodPicker';
import { ReportTable } from '../reports/ReportTable';
import type { Period } from '../reports/report';
import type { IsoDate } from '../types/lead';
import { formatDate } from '../utils/dates';
import { isMissed, recordDay, type FollowUpItem, type RecordLine } from './callLog';
import { WhatHappened, whenText } from './CallRecord';
import { LeadLink, serviceText } from './LeadCells';

interface CallRecordListProps {
  items: readonly FollowUpItem[];
  lines: readonly RecordLine[];
  period: Period;
  today: IsoDate;
  onPeriod: (period: Period) => void;
}

/** How many follow-ups were due in a period and kept, and every line behind it. */
export function CallRecordList({ items, lines, period, today, onPeriod }: CallRecordListProps) {
  const within = (date: IsoDate) => date >= period.from && date <= period.to;
  const due = items.filter(({ date }) => within(date));
  const rows = lines.filter(({ record }) => within(recordDay(record)));
  const stats = [
    ['Follow-ups due', due.length],
    ['Called on time', due.filter(({ state }) => state === 'Called').length],
    ['Called late', due.filter(({ state }) => state === 'Called late').length],
    ['Not called', due.filter(isMissed).length],
  ] as const;

  return (
    <>
      <PeriodPicker period={period} today={today} onChange={onPeriod} />
      <dl className="stats quad">
        {stats.map(([label, count]) => (
          <div key={label} className="stat">
            <dt>{label}</dt>
            <dd className="stat-value">{count}</dd>
          </div>
        ))}
      </dl>
      <ReportTable
        title="Call record"
        description="Every call and every change to a follow-up. Nobody can edit it"
        paged
        rows={rows}
        rowKey={({ key }) => key}
        emptyMessage="Nothing was logged in this period."
        columns={[
          { header: 'When', value: ({ record }) => whenText(record) },
          { header: 'By', value: ({ record }) => record.by },
          {
            header: 'Customer',
            value: ({ lead }) => lead.customerName,
            render: ({ lead }) => (
              <LeadLink lead={lead} page="view">
                {lead.customerName}
              </LeadLink>
            ),
          },
          { header: 'Service', value: ({ lead }) => serviceText(lead) },
          {
            header: 'What happened',
            value: ({ record }) =>
              [
                record.what,
                record.call ? '' : 'no call logged',
                record.undone ? 'undone afterwards' : '',
                record.note,
              ]
                .filter(Boolean)
                .join(', '),
            render: ({ record }) => <WhatHappened record={record} />,
          },
          { header: 'Was due', value: ({ record }) => (record.due ? formatDate(record.due) : null) },
          { header: 'Next', value: ({ record }) => (record.next ? formatDate(record.next) : null) },
        ]}
      />
    </>
  );
}
