import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useNotify } from '../layout/NoticeContext';
import { formatTime, toIsoDate } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import { clockTime, formatMinutes, minutesAt, openDay } from './attendance';
import { checkOffice } from './location';

/** Marks the login and logout of the day. Both work only at the office. */
export function PunchCard() {
  const me = useSignedInUser();
  const { days, rules, saveDay } = useAttendance();
  const notify = useNotify();
  const today = useToday();
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState('');

  const open = openDay(days, me.userId, new Date());
  const record = open ?? days.find((day) => day.userId === me.userId && day.date === today);
  const minutes = record ? minutesAt(record) : null;

  const mark = async () => {
    setChecking(true);
    setProblem('');
    const result = await checkOffice(rules, me.branch);
    setChecking(false);
    if ('problem' in result) {
      setProblem(result.problem);
      return;
    }
    // The time after the check, because finding the place can take a while
    const now = new Date();
    const time = clockTime(now);
    const undo = saveDay(
      open
        ? { ...open, logout: time }
        : {
            userId: me.userId,
            date: toIsoDate(now),
            login: time,
            logout: null,
            branch: result.branch,
            mark: null,
            changedBy: null,
          },
    );
    notify(`${open ? 'Logout' : 'Login'} marked at ${formatTime(time)}, ${result.branch} office.`, undo);
  };

  return (
    <Card title="Attendance today">
      <div className="punch">
        <div>
          <strong>
            {!record?.login
              ? 'You have not marked your login'
              : record.logout
                ? `${formatTime(record.login)} to ${formatTime(record.logout)}`
                : `Working since ${formatTime(record.login)}`}
          </strong>
          <span className="cell-note">
            {minutes !== null
              ? `${formatMinutes(minutes)} at the studio. If a time is wrong, tell the manager.`
              : 'Works only at the office. Your location is checked, but not saved.'}
          </span>
        </div>
        {!record?.logout && (
          <Button disabled={checking} onClick={mark}>
            {checking ? 'Checking your location' : open ? 'Mark logout' : 'Mark login'}
          </Button>
        )}
      </div>
      <p role="alert" className="punch-problem">
        {problem}
      </p>
    </Card>
  );
}
