import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useNotify } from '../layout/NoticeContext';
import { formatTime, toIsoDate } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import { clockTime, formatMinutes, LUNCH, lunchMinutes, minutesAt, openDay } from './attendance';
import { checkOffice } from './location';

type Mark = 'Login' | 'Lunch start' | 'Lunch end' | 'Logout';

/** Marks the login, lunch and logout of the day. All of them work only at the office. */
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

  const atLunch = Boolean(open?.lunchOut && !open.lunchIn);
  const lunch = record ? lunchMinutes(record) : null;

  const mark = async (what: Mark) => {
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
        ? {
            ...open,
            ...(what === 'Lunch start'
              ? { lunchOut: time }
              : what === 'Lunch end'
                ? { lunchIn: time }
                : { logout: time }),
          }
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
    notify(`${what} marked at ${formatTime(time)}, ${result.branch} office.`, undo);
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
                : atLunch
                  ? `At lunch since ${formatTime(record.lunchOut ?? '')}`
                  : `Working since ${formatTime(record.login)}`}
          </strong>
          {lunch !== null && (
            <span className="cell-note">
              Lunch {formatTime(record?.lunchOut ?? '')} to {formatTime(record?.lunchIn ?? '')}, {formatMinutes(lunch)}
              {lunch > LUNCH && <span className="late"> ({formatMinutes(lunch - LUNCH)} over)</span>}
            </span>
          )}
          <span className="cell-note">
            {minutes !== null
              ? `${formatMinutes(Math.max(0, minutes - (lunch ?? 0)))} worked. If a time is wrong, tell the manager.`
              : 'Works only at the office. Your location is checked, but not saved.'}
          </span>
        </div>
        {!record?.logout &&
          (checking ? (
            <Button disabled>Checking your location</Button>
          ) : !open ? (
            <Button onClick={() => mark('Login')}>Mark login</Button>
          ) : (
            <div className="row-actions">
              {!open.lunchIn && (
                <Button
                  className={atLunch ? '' : 'button-secondary'}
                  onClick={() => mark(atLunch ? 'Lunch end' : 'Lunch start')}
                >
                  {atLunch ? 'End lunch' : 'Start lunch'}
                </Button>
              )}
              <Button className={atLunch ? 'button-secondary' : ''} onClick={() => mark('Logout')}>
                Mark logout
              </Button>
            </div>
          ))}
      </div>
      <p role="alert" className="punch-problem">
        {problem}
      </p>
    </Card>
  );
}
