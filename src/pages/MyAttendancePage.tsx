import { useState } from 'react';
import { useAttendance } from '../attendance/AttendanceContext';
import { MonthReport } from '../attendance/MonthReport';
import { PunchCard } from '../attendance/PunchCard';
import { useSignedInUser } from '../auth/AuthContext';
import { MonthPicker } from '../performance/MonthPicker';
import { recentMonths } from '../performance/performance';
import { useToday } from '../utils/useToday';

/** A person's own login, logout and month. */
export function MyAttendancePage() {
  const me = useSignedInUser();
  const { rules } = useAttendance();
  const today = useToday();
  const months = recentMonths(today);
  const [chosen, setChosen] = useState('');
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  return (
    <>
      <div className="page-title">
        <h1>My attendance</h1>
        <p>
          A day is {rules.hours} hours from login to logout, with {rules.breakHours} hour break.
        </p>
      </div>
      <PunchCard />
      <MonthPicker months={months} month={month} onChange={setChosen} />
      <MonthReport person={me} month={month} today={today} showSalary={rules.staffSeeSalary} />
    </>
  );
}
