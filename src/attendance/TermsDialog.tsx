import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { User } from '../types/user';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import { valueOn, WEEKDAYS, withValue, type Weekday } from './attendance';

/** The week off and salary of one person. */
export function TermsDialog({ person, onClose }: { person: User; onClose: () => void }) {
  const { terms, saveTerms } = useAttendance();
  const notify = useNotify();
  const today = useToday();
  const dialog = useRef<HTMLDialogElement>(null);
  const before = terms.find(({ userId }) => userId === person.userId);
  const [weekOff, setWeekOff] = useState<string>((before && valueOn(before.weekOff, today)) ?? '');
  const [salary, setSalary] = useState(String((before && valueOn(before.salary, today)) ?? ''));
  const [start, setStart] = useState(before?.start ?? today);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const weekOffError = weekOff ? undefined : 'Choose the week off';
  const amount = Number(salary);
  const salaryError =
    salary.trim() && !(Number.isFinite(amount) && amount > 0) ? 'Enter the salary as a number' : undefined;
  const startError = start ? undefined : 'Choose a date';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (weekOffError || salaryError || startError) return;
    // A later choice leaves the past as it was
    const undo = saveTerms({
      userId: person.userId,
      start,
      weekOff: withValue(before?.weekOff ?? [], today, weekOff as Weekday),
      salary: salary.trim()
        ? withValue(before?.salary ?? [], `${today.slice(0, 7)}-01`, amount)
        : (before?.salary ?? []),
    });
    notify(`Week off and salary of ${person.name} saved.`, undo);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="terms-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="terms-title">{person.name}</h2>
        <SelectField
          label="Week off"
          required
          placeholder="Choose"
          options={WEEKDAYS}
          value={weekOff}
          onChange={(event) => setWeekOff(event.target.value)}
          error={submitted ? weekOffError : undefined}
          {...(before ? { hint: 'A new day counts from today' } : {})}
        />
        <TextField
          label="Salary a month (₹)"
          inputMode="numeric"
          value={salary}
          onChange={(event) => setSalary(event.target.value)}
          error={submitted ? salaryError : undefined}
          {...(before?.salary.length ? { hint: 'A new salary counts from this month' } : {})}
        />
        <TextField
          label="Count attendance from"
          type="date"
          required
          value={start}
          onChange={(event) => setStart(event.target.value)}
          error={submitted ? startError : undefined}
          hint="Earlier days without a login are not counted as leave"
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save</Button>
        </div>
      </form>
    </dialog>
  );
}
