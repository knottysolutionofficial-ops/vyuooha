import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { User } from '../types/user';
import { formatDate, toIsoDate } from '../utils/dates';
import { useAttendance } from './AttendanceContext';
import { lunchFits, weekOffsOf, type DayResult } from './attendance';
import { dayLabel } from './requestText';

const CHOICES = ['Present', 'Half day', 'Week off', 'Leave'] as const;
const EXTRA = 'None, one more week off';

/** The manager corrects one day, such as a forgotten logout or a week off moved to another day. */
export function DayDialog({ person, day, onClose }: { person: User; day: DayResult; onClose: () => void }) {
  const me = useSignedInUser();
  const book = useAttendance();
  const { saveDay, clearDay } = book;
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<string>(
    day.status === 'Not logged in yet' ? 'Present' : day.status === 'Absent' ? 'Leave' : day.status,
  );
  const [login, setLogin] = useState(day.record?.login ?? '');
  const [logout, setLogout] = useState(day.record?.logout ?? '');
  const [lunchOut, setLunchOut] = useState(day.record?.lunchOut ?? '');
  const [lunchIn, setLunchIn] = useState(day.record?.lunchIn ?? '');
  const [submitted, setSubmitted] = useState(false);
  const present = status === 'Present' || status === 'Half day';
  // A week off on another day takes the place of a usual one
  const replaced = day.record?.insteadOf ?? null;
  const offs = weekOffsOf(day.date.slice(0, 7), person.userId, book);
  const moving = status === 'Week off' && (day.record?.mark === 'off' ? replaced !== null : !offs.includes(day.date));
  const choices = [...offs.filter((date) => date !== day.date), ...(replaced ? [replaced] : [])].sort();
  const [insteadOf, setInsteadOf] = useState(replaced ? dayLabel(replaced) : '');
  const today = day.date === toIsoDate(new Date());
  const loginError = present && !login ? 'Enter the login time' : undefined;
  // Someone still at work today has no logout yet
  const logoutError = present && !logout && !today ? 'Enter the logout time' : undefined;
  const lunchError = !present
    ? undefined
    : (lunchIn && !lunchOut) || (lunchOut && !lunchIn && !(today && !logout))
      ? 'Enter both lunch times, or none'
      : lunchOut && !lunchFits({ login, logout: logout || null, lunchOut, lunchIn: lunchIn || null })
        ? 'Lunch must be between login and logout'
        : undefined;
  const insteadError = moving && !insteadOf ? 'Choose which week off this replaces' : undefined;

  useEffect(() => dialog.current?.showModal(), []);

  const done = (undo: () => void) => {
    notify(`${person.name}, ${formatDate(day.date)} corrected.`, undo);
    onClose();
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (loginError || logoutError || lunchError || insteadError) return;
    done(
      saveDay({
        userId: person.userId,
        date: day.date,
        login: present ? login : null,
        logout: present && logout ? logout : null,
        branch: day.record?.branch ?? (person.branch === 'All' ? null : person.branch),
        mark: present ? null : status === 'Week off' ? 'off' : 'leave',
        changedBy: me.name,
        ...(present
          ? { half: status === 'Half day', lunchOut: lunchOut || null, lunchIn: lunchIn || null }
          : {}),
        ...(moving ? { insteadOf: choices.find((date) => dayLabel(date) === insteadOf) ?? null } : {}),
      }),
    );
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="day-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="day-title">{person.name}</h2>
        <p className="muted">
          {day.weekday}, {formatDate(day.date)}
        </p>
        <SelectField
          label="Status"
          options={CHOICES}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          hint={
            status === 'Week off'
              ? 'A week off saved here never becomes sandwich leave'
              : present
                ? 'The salary goes by the login, lunch and logout times'
                : undefined
          }
        />
        {moving && (
          <SelectField
            label="Instead of"
            required
            placeholder="Choose"
            options={[...choices.map(dayLabel), EXTRA]}
            value={insteadOf}
            onChange={(event) => setInsteadOf(event.target.value)}
            error={submitted ? insteadError : undefined}
            hint="They work on that day instead"
          />
        )}
        {present && (
          <div className="form-grid leave-dates">
            <TextField
              label="Login"
              type="time"
              required
              value={login}
              onChange={(event) => setLogin(event.target.value)}
              error={submitted ? loginError : undefined}
            />
            <TextField
              label="Logout"
              type="time"
              value={logout}
              onChange={(event) => setLogout(event.target.value)}
              error={submitted ? logoutError : undefined}
              hint="Earlier than the login means after midnight"
            />
            <TextField
              label="Lunch start"
              type="time"
              value={lunchOut}
              onChange={(event) => setLunchOut(event.target.value)}
              error={submitted ? lunchError : undefined}
            />
            <TextField
              label="Lunch end"
              type="time"
              value={lunchIn}
              onChange={(event) => setLunchIn(event.target.value)}
              hint="Empty counts as 1 hour"
            />
          </div>
        )}
        <div className="dialog-actions">
          {day.record?.changedBy && !day.record.login && (
            <button
              type="button"
              className="text-button"
              onClick={() => done(clearDay(person.userId, day.date))}
            >
              Remove correction
            </button>
          )}
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save day</Button>
        </div>
      </form>
    </dialog>
  );
}
