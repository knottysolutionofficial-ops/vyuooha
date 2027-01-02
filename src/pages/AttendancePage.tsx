import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAttendance } from '../attendance/AttendanceContext';
import {
  earnsOvertime,
  formatMinutes,
  isOutdated,
  monthDays,
  openDay,
  payFor,
  shiftOn,
  totalsOf,
  valueOn,
  type DayResult,
  type Payslip,
} from '../attendance/attendance';
import { DayBadge } from '../attendance/DayBadge';
import { DayDialog } from '../attendance/DayDialog';
import { MonthReport } from '../attendance/MonthReport';
import { PayslipButton } from '../attendance/PayslipButton';
import { RequestsCard } from '../attendance/RequestsCard';
import { RulesCard } from '../attendance/RulesCard';
import { TermsDialog } from '../attendance/TermsDialog';
import { useStaff, useWaitingRequests } from '../attendance/useStaff';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable } from '../components/DataTable';
import { SelectField } from '../components/SelectField';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { useNotify } from '../layout/NoticeContext';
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
  { view: 'leave', label: 'Leave and week offs' },
  { view: 'settings', label: 'Attendance settings' },
] as const;
const EVERYONE = 'All employees';

/** For the manager and MD: who is at work, the month with the salaries, and the rules. A manager is
    not listed here and cannot change their own salary or another manager's: the MD looks after those. */
export function AttendancePage() {
  const me = useSignedInUser();
  const { branch, place } = useLayout();
  const notify = useNotify();
  const book = useAttendance();
  const { days, terms, rules, payslips, requests, givePayslips } = book;
  const everyone = useStaff(branch);
  const inBoth = useStaff('All');
  const waiting = useWaitingRequests();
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
  const staff = (view === 'leave' ? inBoth : everyone).filter(
    (user) =>
      // Someone who left stays in the months they worked
      user.active || days.some((day) => day.userId === user.userId && day.date.startsWith(month.key)),
  );
  const person = staff.find(({ userId }) => userId === personId);
  const shown = person ? [person] : staff;
  const now = new Date();
  const termsFor = (user: User) => terms.find(({ userId }) => userId === user.userId);

  const todayRows = staff
    .filter((user) => user.active)
    .map((user) => {
      const open = openDay(days, user.userId, now);
      const result = monthDays(today.slice(0, 7), today, user, book).find(({ date }) => date === today);
      const day = {
        status: open ? ('Present' as const) : (result?.status ?? ('Not logged in yet' as const)),
        workedWeekOff: result?.workedWeekOff ?? false,
        sandwich: result?.sandwich ?? false,
      };
      return {
        user,
        day,
        record: open ?? result?.record ?? null,
        shift: shiftOn(user, termsFor(user), today),
        late: result?.late ?? 0,
      };
    });
  const monthOver = month.key < today.slice(0, 7);
  const monthRows = shown.map((user) => {
    const results = monthDays(month.key, today, user, book);
    const totals = totalsOf(results, openDay(days, user.userId, now));
    const pay = results.length > 0 ? payFor(month.key, totals, termsFor(user), rules) : null;
    const given = payslips.find((slip) => slip.userId === user.userId && slip.month === month.key);
    const slip: Payslip | null = pay && {
      userId: user.userId,
      month: month.key,
      name: termsFor(user)?.fullName ?? user.name,
      role: user.role,
      branch: user.branch === 'All' ? null : user.branch,
      totals,
      pay,
      givenBy: me.name,
      givenOn: today,
    };
    return { user, totals, pay, given, slip, due: Boolean(slip && (!given || isOutdated(given, totals, pay))) };
  });
  const dueSlips = monthOver ? monthRows.flatMap(({ due, slip }) => (due && slip ? [slip] : [])) : [];
  const give = (slips: readonly Payslip[]) =>
    notify(
      slips.length === 1 ? `Payslip given to ${slips[0]?.name}.` : `${slips.length} payslips given.`,
      givePayslips(slips),
    );
  const openRequests = requests.filter(
    (item) =>
      item.status === 'Waiting' &&
      shown.some(({ userId }) => userId === item.userId) &&
      item.from.slice(0, 7) <= month.key &&
      month.key <= item.to.slice(0, 7),
  ).length;
  const openLogouts = monthRows.reduce((sum, { totals }) => sum + totals.missingLogout, 0);
  const openLunches = monthRows.reduce((sum, { totals }) => sum + totals.missingLunch, 0);
  const employeeFilter = (
    <SelectField
      label="Employee"
      options={[EVERYONE, ...staff.map(({ name }) => name)]}
      value={person?.name ?? EVERYONE}
      onChange={(event) =>
        setPersonId(staff.find(({ name }) => name === event.target.value)?.userId ?? '')
      }
    />
  );
  const officesMissing = Object.values(rules.offices).some((point) => point === null);

  return (
    <>
      <div className="page-title">
        <h1>Staff & Artists</h1>
        <p>{place}. Staff can mark login and logout only at the office.</p>
      </div>
      <ViewTabs
        label="Attendance"
        tabs={TABS.map((tab) => (tab.view === 'leave' && waiting > 0 ? { ...tab, count: waiting, alert: true } : tab))}
        current={view}
      />

      {view !== 'settings' && officesMissing && (
        <p className="late">
          An office location is not set, so staff there cannot mark their login. Set it in Attendance settings.
        </p>
      )}

      {view === 'today' && (
        <Card
          title="Today"
          description={`${formatDate(today)}, ${todayRows.filter(({ day }) => day.status === 'Present' || day.status === 'Half day').length} of ${todayRows.length} present`}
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
                header: 'Shift',
                render: ({ shift }) => (shift ? `${formatTime(shift.start)} to ${formatTime(shift.end)}` : 'Not set'),
              },
              { header: 'Status', render: ({ day }) => <DayBadge day={day} /> },
              {
                header: 'Login',
                render: ({ record, late }) =>
                  record?.login ? (
                    <>
                      {formatTime(record.login)}
                      {late > 0 && <span className="cell-note late">Late by {formatMinutes(late)}</span>}
                    </>
                  ) : (
                    '–'
                  ),
              },
              {
                header: 'Lunch',
                render: ({ record }) =>
                  !record?.lunchOut
                    ? '–'
                    : record.lunchIn
                      ? `${formatTime(record.lunchOut)} to ${formatTime(record.lunchIn)}`
                      : `Since ${formatTime(record.lunchOut)}`,
              },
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
          <div className="attendance-filters">
            <MonthPicker months={months} month={month} onChange={setChosen} />
            {employeeFilter}
            {dueSlips.length > 1 && (
              <Button onClick={() => give(dueSlips)}>Give {dueSlips.length} payslips</Button>
            )}
          </div>
          {dueSlips.length > 0 && openRequests + openLogouts + openLunches > 0 && (
            <p className="late">
              Before you give payslips, check: leave requests waiting {openRequests}, days without a logout{' '}
              {openLogouts}, days without a lunch end {openLunches}.
            </p>
          )}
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
              { header: 'Branch', value: ({ user }) => (user.branch === 'All' ? 'Both' : user.branch) },
              { header: 'Present', numeric: true, value: ({ totals }) => totals.present },
              { header: 'Half days', numeric: true, value: ({ totals }) => totals.half },
              { header: 'Leave', numeric: true, value: ({ totals }) => totals.leave },
              { header: 'Not approved', numeric: true, value: ({ totals }) => totals.absent },
              { header: 'Sandwich', numeric: true, value: ({ totals }) => totals.sandwich },
              { header: 'Week off', numeric: true, value: ({ totals }) => totals.weekOffs },
              { header: 'Week off worked', numeric: true, value: ({ totals }) => totals.weekOffWorked },
              { header: 'Week off half worked', numeric: true, value: ({ totals }) => totals.weekOffHalf },
              { header: 'Logout missing', numeric: true, value: ({ totals }) => totals.missingLogout },
              { header: 'Days late', numeric: true, value: ({ totals }) => totals.lateDays },
              { header: 'Hours worked', numeric: true, value: ({ totals }) => formatMinutes(totals.worked) },
              { header: 'Hours short', numeric: true, value: ({ totals }) => formatMinutes(Math.round(totals.short)) },
              {
                header: 'Overtime',
                numeric: true,
                value: ({ user, totals }) =>
                  earnsOvertime(user.role) ? formatMinutes(totals.overtime) : null,
              },
              { header: 'Salary a month', numeric: true, value: ({ pay }) => pay?.salary ?? null, format: formatRupees },
              { header: 'One day', numeric: true, value: ({ pay }) => pay?.day ?? null, format: formatRupees },
              { header: 'Leave cut', numeric: true, value: ({ pay }) => pay?.leaveCut ?? null, format: formatRupees },
              { header: 'Hours cut', numeric: true, value: ({ pay }) => pay?.shortCut ?? null, format: formatRupees },
              { header: 'Late cut', numeric: true, value: ({ pay }) => pay?.lateCut ?? null, format: formatRupees },
              { header: 'Week off extra', numeric: true, value: ({ pay }) => pay?.weekOffPay ?? null, format: formatRupees },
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
              {
                header: 'Payslip',
                value: ({ given, due }) => (!given ? null : due ? 'Changed since it was given' : 'Given'),
                render: ({ user, given, slip, due }) =>
                  !monthOver ? (
                    'After the month'
                  ) : (
                    <div className="row-actions">
                      {due && slip && (
                        <Button
                          className="button-small"
                          aria-label={`Give payslip to ${user.name}`}
                          onClick={() => give([slip])}
                        >
                          {given ? 'Changed, give again' : 'Give'}
                        </Button>
                      )}
                      {given && <PayslipButton slip={given} />}
                      {!slip && !given && '–'}
                    </div>
                  ),
              },
            ]}
          />
          <p className="muted report-note">
            One day is the salary divided by the days of the month without the {rules.weekOffs} week offs. Leave
            takes off a day. The other days are paid by the hours worked: login to logout without lunch, against
            the shift without 1 hour for lunch. Coming more than {rules.graceMinutes} minutes late takes off at least{' '}
            {rules.lateCutHours} hour. Work on a week off is paid on top, also by the hours. Artists and
            admins are paid for longer days as overtime, from {rules.overtimeFrom} extra minutes in a day. Leave includes the days nobody approved and the
            sandwiches. Choose an employee to see or correct the days. Staff see a payslip once you give it.
          </p>
          {person && (
            <MonthReport person={person} month={month} today={today} showSalary onEdit={setEditing} />
          )}
        </>
      )}

      {view === 'leave' && (
        <>
          <div className="attendance-filters">{employeeFilter}</div>
          <RequestsCard staff={person ? [person] : inBoth} />
        </>
      )}

      {view === 'settings' && (
        <>
          <Card title="Week off, shift and salary" description="For each person">
            <DataTable
              label="Week off, shift and salary"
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
                  header: 'Shift',
                  render: (user) => {
                    const shift = shiftOn(user, termsFor(user), today);
                    return shift ? (
                      `${formatTime(shift.start)} to ${formatTime(shift.end)}`
                    ) : (
                      <span className="late">Not set</span>
                    );
                  },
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
