import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAttendance } from '../attendance/AttendanceContext';
import {
  earnsOvertime,
  formatMinutes,
  hasAttendance,
  monthDays,
  openDay,
  payFor,
  totalsOf,
  valueOn,
  type DayResult,
} from '../attendance/attendance';
import { DayDialog } from '../attendance/DayDialog';
import { MonthReport } from '../attendance/MonthReport';
import { RulesCard } from '../attendance/RulesCard';
import { TermsDialog } from '../attendance/TermsDialog';
import { canChange } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { useUsers } from '../auth/UsersContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable } from '../components/DataTable';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { MonthPicker } from '../performance/MonthPicker';
import { recentMonths } from '../performance/performance';
import { ReportTable } from '../reports/ReportTable';
import type { User } from '../types/user';
import { formatDate, formatTime } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';

const TABS = [
  { view: 'today', label: 'Today' },
  { view: 'month', label: 'Month and salary' },
  { view: 'settings', label: 'Settings' },
] as const;

/** For the manager and MD: who is at work, the month with the salaries, and the rules. A manager is
    not listed here and cannot change their own salary or another manager's: the MD looks after those. */
export function AttendancePage() {
  const me = useSignedInUser();
  const { branch, place } = useLayout();
  const { users } = useUsers();
  const { days, terms, rules } = useAttendance();
  const [params] = useSearchParams();
  const today = useToday();
  const months = recentMonths(today);
  const [chosen, setChosen] = useState('');
  const [personId, setPersonId] = useState('');
  const [editing, setEditing] = useState<DayResult | null>(null);
  const [termsOf, setTermsOf] = useState<User | null>(null);
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  const view = TABS.find((tab) => tab.view === params.get('view'))?.view ?? 'today';
  const staff = users.filter(
    (user) =>
      hasAttendance(user.role) &&
      user.userId !== me.userId &&
      canChange(me, user) &&
      (branch === 'All' || user.branch === branch || user.branch === 'All') &&
      // Someone who left stays in the months they worked
      (user.active || days.some((day) => day.userId === user.userId && day.date.startsWith(month.key))),
  );
  const now = new Date();
  const termsFor = (user: User) => terms.find(({ userId }) => userId === user.userId);

  const todayRows = staff
    .filter((user) => user.active)
    .map((user) => {
      const open = openDay(days, user.userId, now);
      const day = monthDays(today.slice(0, 7), today, user, days, termsFor(user), rules).find(
        ({ date }) => date === today,
      );
      return { user, record: open ?? day?.record ?? null, status: open ? 'Present' : (day?.status ?? 'Not logged in yet') };
    });
  const monthRows = staff.map((user) => {
    const results = monthDays(month.key, today, user, days, termsFor(user), rules);
    const totals = totalsOf(results, openDay(days, user.userId, now));
    return { user, totals, pay: payFor(month.key, totals, termsFor(user), rules) };
  });
  const person = staff.find(({ userId }) => userId === personId);
  const officesMissing = Object.values(rules.offices).some((point) => point === null);

  return (
    <>
      <div className="page-title">
        <h1>Staff attendance</h1>
        <p>{place}. Staff can mark login and logout only at the office.</p>
      </div>
      <ViewTabs label="Attendance" tabs={TABS} current={view} />

      {view !== 'settings' && officesMissing && (
        <p className="late">
          An office location is not set, so staff there cannot mark their login. Set it in Settings.
        </p>
      )}

      {view === 'today' && (
        <Card
          title="Today"
          description={`${formatDate(today)}, ${todayRows.filter(({ status }) => status === 'Present').length} of ${todayRows.length} present`}
        >
          <DataTable
            label="Attendance today"
            rows={todayRows}
            rowKey={({ user }) => user.userId}
            emptyMessage="No staff in this branch yet."
            columns={[
              { header: 'Name', render: ({ user }) => <strong>{user.name}</strong> },
              { header: 'Branch', render: ({ user, record }) => record?.branch ?? (user.branch === 'All' ? 'Both' : user.branch) },
              {
                header: 'Status',
                render: ({ status }) => (
                  <span
                    className={`badge badge-${status === 'Present' ? 'good' : status === 'Leave' ? 'bad' : status === 'Week off' ? 'neutral' : 'warm'}`}
                  >
                    {status}
                  </span>
                ),
              },
              { header: 'Login', render: ({ record }) => (record?.login ? formatTime(record.login) : '–') },
              {
                header: 'Logout',
                render: ({ record }) =>
                  record?.logout ? formatTime(record.logout) : record?.login ? 'Working now' : '–',
              },
            ]}
          />
        </Card>
      )}

      {view === 'month' && (
        <>
          <MonthPicker months={months} month={month} onChange={setChosen} />
          <ReportTable
            title={`Attendance and salary, ${month.name}`}
            description={month === months.at(-1) ? 'Up to today' : 'Whole month'}
            rows={monthRows}
            rowKey={({ user }) => user.userId}
            emptyMessage="No staff in this branch yet."
            columns={[
              {
                header: 'Name',
                value: ({ user }) => user.name,
                render: ({ user }) => (
                  <button
                    type="button"
                    className="text-button"
                    aria-pressed={user.userId === personId}
                    onClick={() => setPersonId(user.userId === personId ? '' : user.userId)}
                  >
                    {user.name}
                  </button>
                ),
              },
              { header: 'Present', numeric: true, value: ({ totals }) => totals.present },
              { header: 'Week off', numeric: true, value: ({ totals }) => totals.weekOffs },
              { header: 'Leave', numeric: true, value: ({ totals }) => totals.leave },
              {
                header: 'Overtime',
                numeric: true,
                value: ({ user, totals }) =>
                  earnsOvertime(user.role) ? formatMinutes(totals.overtime) : null,
              },
              { header: 'Salary a month', numeric: true, value: ({ pay }) => pay?.salary ?? null, format: formatRupees },
              { header: 'Leave cut', numeric: true, value: ({ pay }) => pay?.leaveCut ?? null, format: formatRupees },
              {
                header: 'Overtime pay',
                numeric: true,
                value: ({ user, pay }) => (pay && earnsOvertime(user.role) ? pay.overtimePay : null),
                format: formatRupees,
              },
              {
                header: month === months.at(-1) ? 'To pay so far' : 'To pay',
                numeric: true,
                value: ({ pay }) => pay?.payable ?? null,
                format: formatRupees,
              },
            ]}
          />
          <p className="muted report-note">
            One day is the salary divided by the days in the month. Days present and week offs are paid,
            leave is not. Only artists get overtime. Click a name to see or correct the days.
          </p>
          {person && (
            <MonthReport person={person} month={month} today={today} showSalary onEdit={setEditing} />
          )}
        </>
      )}

      {view === 'settings' && (
        <>
          <Card title="Week off and salary" description="For each person">
            <DataTable
              label="Week off and salary"
              rows={staff.filter((user) => user.active)}
              rowKey={(user) => user.userId}
              emptyMessage="No staff in this branch yet."
              columns={[
                { header: 'Name', render: (user) => <strong>{user.name}</strong> },
                { header: 'Role', render: (user) => user.role },
                {
                  header: 'Week off',
                  render: (user) =>
                    valueOn(termsFor(user)?.weekOff ?? [], today) ?? <span className="late">Not set</span>,
                },
                {
                  header: 'Salary a month',
                  render: (user) => {
                    const salary = valueOn(termsFor(user)?.salary ?? [], today);
                    return salary === null ? <span className="late">Not set</span> : formatRupees(salary);
                  },
                },
                {
                  header: 'Action',
                  render: (user) => (
                    <Button
                      className="button-secondary button-small"
                      aria-label={`Set week off and salary of ${user.name}`}
                      onClick={() => setTermsOf(user)}
                    >
                      {termsFor(user) ? 'Change' : 'Set'}
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
          <RulesCard />
        </>
      )}

      {person && editing && (
        <DayDialog person={person} day={editing} onClose={() => setEditing(null)} />
      )}
      {termsOf && <TermsDialog person={termsOf} onClose={() => setTermsOf(null)} />}
    </>
  );
}
