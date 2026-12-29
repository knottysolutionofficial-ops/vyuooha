import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { User } from '../types/user';
import { formatDate, toIsoDate } from '../utils/dates';
import { useAttendance } from './AttendanceContext';
import type { DayResult } from './attendance';

const CHOICES = ['Present', 'Week off', 'Leave'] as const;

/** The manager corrects one day, such as a forgotten logout or a week off moved to another day. */
export function DayDialog({ person, day, onClose }: { person: User; day: DayResult; onClose: () => void }) {
  const me = useSignedInUser();
  const { saveDay, clearDay } = useAttendance();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<string>(
    day.status === 'Not logged in yet' ? 'Present' : day.status,
  );
  const [login, setLogin] = useState(day.record?.login ?? '');
  const [logout, setLogout] = useState(day.record?.logout ?? '');
  const [submitted, setSubmitted] = useState(false);
  const present = status === 'Present';
  const today = day.date === toIsoDate(new Date());
  const loginError = present && !login ? 'Enter the login time' : undefined;
  // Someone still at work today has no logout yet
  const logoutError = present && !logout && !today ? 'Enter the logout time' : undefined;

  useEffect(() => dialog.current?.showModal(), []);

  const done = (undo: () => void) => {
    notify(`${person.name}, ${formatDate(day.date)} corrected.`, undo);
    onClose();
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (loginError || logoutError) return;
    done(
      saveDay({
        userId: person.userId,
        date: day.date,
        login: present ? login : null,
        logout: present && logout ? logout : null,
        branch: day.record?.branch ?? (person.branch === 'All' ? null : person.branch),
        mark: present ? null : status === 'Week off' ? 'off' : 'leave',
        changedBy: me.name,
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
        />
        {present && (
          <div className="form-grid">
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
