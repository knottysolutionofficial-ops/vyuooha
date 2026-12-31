import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ReportTable, type ReportColumn } from '../reports/ReportTable';
import type { User } from '../types/user';
import { formatDate, formatTime } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { useAttendance } from './AttendanceContext';
import {
  earnsOvertime,
  formatMinutes,
  monthDays,
  openDay,
  payFor,
  totalsOf,
  type DayResult,
  type DayStatus,
} from './attendance';

const BADGES: Record<DayStatus, string> = {
  Present: 'badge-good',
  'Week off': 'badge-neutral',
  Leave: 'badge-bad',
  'Not logged in yet': 'badge-warm',
};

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
  const { days, terms, rules } = useAttendance();
  const mine = terms.find(({ userId }) => userId === person.userId);
  const results = monthDays(month.key, today, person, days, mine, rules);
  const open = openDay(days, person.userId, new Date());
  const totals = totalsOf(results, open);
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
    { label: 'Week off', value: totals.weekOffs },
    { label: 'Leave', value: totals.leave },
    ...(overtime ? [{ label: 'Overtime', value: formatMinutes(totals.overtime) }] : []),
    // Their own page has a card with every part of it
    ...(pay && onEdit ? [{ label: 'Salary so far', value: formatRupees(pay.payable) }] : []),
  ];
  const soFar = month.key === today.slice(0, 7);
  const columns: ReportColumn<DayResult>[] = [
    { header: 'Date', value: (day) => day.date, render: (day) => formatDate(day.date) },
    { header: 'Day', value: (day) => day.weekday },
    {
      header: 'Status',
      value: (day) => (day.workedWeekOff ? 'Present on week off' : day.status),
      render: (day) => (
        <span className={`badge ${BADGES[day.status]}`}>
          {day.workedWeekOff ? 'Present on week off' : day.status}
        </span>
      ),
    },
    { header: 'Login', value: ({ record }) => (record?.login ? formatTime(record.login) : null) },
    { header: 'Logout', value: logoutText },
    {
      header: 'Time at studio',
      numeric: true,
      value: (day) => (day.minutes === null ? null : formatMinutes(day.minutes)),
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
      {showSalary && !onEdit && (
        <Card title={`My salary, ${month.name}`} description="Only you and the management see this">
          {pay ? (
            <>
              <dl className="facts">
                <div>
                  <dt>Salary a month</dt>
                  <dd>{formatRupees(pay.salary)}</dd>
                </div>
                <div>
                  <dt>Cut for leave</dt>
                  <dd>{formatRupees(pay.leaveCut)}</dd>
                </div>
                {overtime && (
                  <div>
                    <dt>Overtime pay</dt>
                    <dd>{formatRupees(pay.overtimePay)}</dd>
                  </div>
                )}
                <div>
                  <dt>{soFar ? 'Earned so far' : 'Salary for the month'}</dt>
                  <dd>
                    <strong>{formatRupees(pay.payable)}</strong>
                  </dd>
                </div>
              </dl>
              <p className="muted salary-note">
                {soFar ? 'Counted up to today. ' : ''}One day is the salary divided by the days in the
                month. Days present and week offs are paid, leave is not.
              </p>
            </>
          ) : (
            <p className="empty">Your salary is not set yet. Ask the manager.</p>
          )}
        </Card>
      )}
      {!mine && (
        <p className="muted">
          Leave and week offs are counted once the manager sets the week off in Staff attendance, Settings.
        </p>
      )}
      <ReportTable
        title={onEdit ? `${person.name}, ${month.name}` : `My attendance, ${month.name}`}
        {...(totals.missingLogout
          ? { description: `${totals.missingLogout} without a logout time` }
          : {})}
        rows={[...results].reverse()}
        rowKey={(day) => day.date}
        emptyMessage="No attendance in this month."
        columns={columns}
      />
    </>
  );
}
