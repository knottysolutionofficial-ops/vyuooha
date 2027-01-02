import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ReportTable, type ReportColumn } from '../reports/ReportTable';
import type { User } from '../types/user';
import { formatDate, formatTime } from '../utils/dates';
import { formatRupees, signedRupees } from '../utils/money';
import { useAttendance } from './AttendanceContext';
import {
  earnsOvertime,
  formatMinutes,
  monthDays,
  openDay,
  payFor,
  payslipLines,
  totalsOf,
  type DayResult,
} from './attendance';
import { DayBadge, dayText } from './DayBadge';
import { PayslipButton } from './PayslipButton';

interface MonthReportProps {
  person: User;
  month: { key: string; name: string };
  today: string;
  showSalary: boolean;
  /** Lets the manager correct a day. */
  onEdit?: (day: DayResult) => void;
}

/** One person's month: the totals, then every day, latest first. */
export function MonthReport({ person, month, today, showSalary, onEdit }: MonthReportProps) {
  const book = useAttendance();
  const { days, terms, rules, payslips } = book;
  const mine = terms.find(({ userId }) => userId === person.userId);
  const results = monthDays(month.key, today, person, book);
  const open = openDay(days, person.userId, new Date());
  const totals = totalsOf(results, open);
  // What they were given counts for them, not what was corrected since
  const slip = onEdit
    ? undefined
    : payslips.find(({ userId, month: of }) => userId === person.userId && of === month.key);
  const pay = showSalary ? payFor(month.key, totals, mine, rules) : null;
  const overtime = earnsOvertime(person.role);
  const logoutText = ({ record }: DayResult) =>
    record?.logout
      ? formatTime(record.logout)
      : !record?.login
        ? null
        : record.date === open?.date
          ? 'Working now'
          : 'Missing';

  const figures = [
    { label: 'Days present', value: totals.present },
    { label: 'Half days', value: totals.half },
    { label: 'Leave', value: totals.leave },
    { label: 'Week off', value: totals.weekOffs },
    { label: 'Week offs worked', value: totals.weekOffWorked + totals.weekOffHalf / 2 },
    { label: 'Days late', value: totals.lateDays },
    { label: 'Hours worked', value: formatMinutes(totals.worked) },
    { label: 'Hours short', value: formatMinutes(totals.short) },
    ...(overtime ? [{ label: 'Overtime', value: formatMinutes(totals.overtime) }] : []),
    // Their own page has a card with every part of it
    ...(pay && onEdit ? [{ label: 'Salary so far', value: formatRupees(pay.payable) }] : []),
  ];
  const money = slip ?? (pay ? { totals, pay, role: person.role } : null);
  const soFar = month.key === today.slice(0, 7);
  const columns: ReportColumn<DayResult>[] = [
    { header: 'Date', value: (day) => day.date, render: (day) => formatDate(day.date) },
    { header: 'Day', value: (day) => day.weekday },
    {
      header: 'Status',
      value: dayText,
      render: (day) => <DayBadge day={day} />,
    },
    { header: 'Login', value: ({ record }) => (record?.login ? formatTime(record.login) : null) },
    {
      header: 'Lunch',
      value: ({ record }) =>
        record?.lunchOut
          ? `${formatTime(record.lunchOut)} to ${record.lunchIn ? formatTime(record.lunchIn) : record.date === open?.date ? 'now' : 'missing'}`
          : null,
    },
    { header: 'Logout', value: logoutText },
    {
      header: 'Late by',
      numeric: true,
      value: (day) => (day.late ? formatMinutes(day.late) : null),
    },
    {
      header: 'Hours worked',
      numeric: true,
      value: (day) => (day.worked === null ? null : formatMinutes(day.worked)),
    },
    {
      header: 'Short by',
      numeric: true,
      value: (day) => (day.short && !day.isWeekOff && day.record?.date !== open?.date ? formatMinutes(Math.round(day.short)) : null),
    },
    ...(overtime
      ? [
          {
            header: 'Overtime',
            numeric: true,
            value: (day: DayResult) => (day.overtime ? formatMinutes(day.overtime) : null),
          },
        ]
      : []),
    { header: 'Corrected by', value: ({ record }) => record?.changedBy ?? null },
    ...(onEdit
      ? [
          {
            header: 'Action',
            value: () => null,
            render: (day: DayResult) => (
              <Button
                className="button-secondary button-small"
                aria-label={`Correct ${formatDate(day.date)}`}
                onClick={() => onEdit(day)}
              >
                Correct
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <dl className="stats report-stats">
        {figures.map(({ label, value }) => (
          <div key={label} className="stat">
            <dt>{label}</dt>
            <dd className="stat-value">{value}</dd>
          </div>
        ))}
      </dl>
      {!onEdit && (showSalary || slip) && (
        <Card
          title={slip ? `My payslip, ${month.name}` : `My salary, ${month.name}`}
          description="Only you and the management see this"
        >
          {money ? (
            <>
              <dl className="facts">
                {payslipLines(money).money.map(({ label, value }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{signedRupees(value)}</dd>
                  </div>
                ))}
                <div>
                  <dt>{soFar ? 'Earned so far' : 'Net salary'}</dt>
                  <dd>
                    <strong>{formatRupees(money.pay.payable)}</strong>
                  </dd>
                </div>
              </dl>
              <p className="muted salary-note">
                {soFar ? 'Counted up to today. ' : ''}One working day is {formatRupees(money.pay.day)}: the
                salary divided by the days of the month without the {rules.weekOffs} week offs. Each day is paid by
                the hours worked.
              </p>
              {slip && <PayslipButton slip={slip} />}
            </>
          ) : (
            <p className="empty">Your salary is not set yet. Ask the manager.</p>
          )}
        </Card>
      )}
      {!mine && (
        <p className="muted">
          Leave and week offs are counted once the manager sets the week off in Staff &amp; Artists, Attendance settings.
        </p>
      )}
      <ReportTable
        title={onEdit ? `${person.name}, ${month.name}` : `My attendance, ${month.name}`}
        {...(totals.missingLogout + totals.missingLunch
          ? { description: `${totals.missingLogout} without a logout, ${totals.missingLunch} without a lunch end` }
          : {})}
        rows={[...results].reverse()}
        rowKey={(day) => day.date}
        emptyMessage="No attendance in this month."
        columns={columns}
      />
    </>
  );
}
