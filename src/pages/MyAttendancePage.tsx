import { useEffect, useState } from 'react';
import { useAttendance } from '../attendance/AttendanceContext';
import { shiftOn } from '../attendance/attendance';
import { MonthReport } from '../attendance/MonthReport';
import { MyLeaveCard } from '../attendance/MyLeaveCard';
import { PayslipButton } from '../attendance/PayslipButton';
import { monthName } from '../attendance/payslipPdf';
import { PunchCard } from '../attendance/PunchCard';
import { useSignedInUser } from '../auth/AuthContext';
import { Card } from '../components/Card';
import { DataTable } from '../components/DataTable';
import { remember } from '../notifications/remembered';
import { useNotices } from '../notifications/useNotices';
import { MonthPicker } from '../performance/MonthPicker';
import { recentMonths } from '../performance/performance';
import { formatDate, formatTime } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';

/** A person's own login, logout and month. */
export function MyAttendancePage() {
  const me = useSignedInUser();
  const { rules, terms, payslips } = useAttendance();
  const today = useToday();
  const months = recentMonths(today);
  const [chosen, setChosen] = useState('');
  // Everything the news is about stands on this page
  const news = JSON.stringify(useNotices('All').flatMap((notice) => (notice.news ? [notice.key] : [])));
  useEffect(() => remember('read', me.userId, JSON.parse(news) as string[]), [news, me.userId]);
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;
  const shift = shiftOn(me, terms.find(({ userId }) => userId === me.userId), today);
  const slips = payslips
    .filter(({ userId }) => userId === me.userId)
    .sort((a, b) => b.month.localeCompare(a.month));

  return (
    <>
      <div className="page-title">
        <h1>My attendance</h1>
        <p>
          {shift
            ? `Your shift is ${formatTime(shift.start)} to ${formatTime(shift.end)}`
            : `A day is ${rules.hours} hours from login to logout`}
          , with 1 hour for lunch. The salary
          goes by the hours worked.
          {shift && rules.lateCutHours > 0 &&
            ` Coming more than ${rules.graceMinutes} minutes late takes off ${rules.lateCutHours} hour of salary.`}
        </p>
      </div>
      <PunchCard />
      <MyLeaveCard />
      {slips.length > 0 && (
        <Card title="My payslips" description="Only you and the management see this">
          <DataTable
            label="My payslips"
            rows={slips}
            rowKey={({ month: of }) => of}
            emptyMessage="No payslips yet."
            columns={[
              { header: 'Month', render: (slip) => <strong>{monthName(slip.month)}</strong> },
              { header: 'Net salary', render: (slip) => formatRupees(slip.pay.payable) },
              { header: 'Given on', render: (slip) => formatDate(slip.givenOn) },
              { header: 'Payslip', render: (slip) => <PayslipButton slip={slip} /> },
            ]}
          />
        </Card>
      )}
      <MonthPicker months={months} month={month} onChange={setChosen} />
      <MonthReport person={me} month={month} today={today} showSalary={rules.staffSeeSalary} />
    </>
  );
}
