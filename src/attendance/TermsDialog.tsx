import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { User } from '../types/user';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import {
  FIRST_TERMS,
  plannedWeekOffs,
  shiftOn,
  valueOn,
  WEEK_OFF_PLANS,
  withValue,
} from './attendance';

/** The week off, working time and salary of one person. */
export function TermsDialog({ person, onClose }: { person: User; onClose: () => void }) {
  const { terms, rules, saveTerms } = useAttendance();
  const notify = useNotify();
  const today = useToday();
  const dialog = useRef<HTMLDialogElement>(null);
  const before = terms.find(({ userId }) => userId === person.userId);
  const [weekOff, setWeekOff] = useState<string>(
    (before ? valueOn(before.weekOff, today) : FIRST_TERMS[person.username]?.weekOff) ?? '',
  );
  const shift = shiftOn(person, before, today);
  const [shiftStart, setShiftStart] = useState(shift?.start ?? '');
  const [shiftEnd, setShiftEnd] = useState(shift?.end ?? '');
  const [fullName, setFullName] = useState(before?.fullName ?? '');
  const [salary, setSalary] = useState(String((before && valueOn(before.salary, today)) ?? ''));
  const [start, setStart] = useState(before?.start ?? today);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const plan = WEEK_OFF_PLANS.find((item) => item === weekOff);
  const planned = plan
    ? plannedWeekOffs(today.slice(0, 7), plan, rules.weekOffs).map((date) => Number(date.slice(8))).join(', ')
    : '';
  const month = new Date(`${today}T00:00:00`).toLocaleDateString('en-IN', { month: 'long' });
  const shiftError =
    Boolean(shiftStart) !== Boolean(shiftEnd) || (shift && !shiftStart)
      ? 'Enter both times'
      : shiftStart && shiftStart === shiftEnd
        ? 'The end must be another time'
        : undefined;
  const weekOffError = plan ? undefined : 'Choose the week off';
  const amount = Number(salary);
  const salaryError =
    salary.trim() && !(Number.isFinite(amount) && amount > 0) ? 'Enter the salary as a number' : undefined;
  const startError = start ? undefined : 'Choose a date';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!plan || salaryError || startError || shiftError) return;
    // A later choice leaves the past as it was
    const undo = saveTerms({
      userId: person.userId,
      start,
      weekOff: withValue(before?.weekOff ?? [], today, plan),
      salary: salary.trim()
        ? withValue(before?.salary ?? [], `${today.slice(0, 7)}-01`, amount)
        : (before?.salary ?? []),
      // The time that counted until now stays for the days before
      ...(shiftStart
        ? {
            shift: withValue(
              before?.shift ?? (shift ? [{ from: start, value: shift }] : []),
              today,
              { start: shiftStart, end: shiftEnd },
            ),
          }
        : {}),
      ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
    });
    notify(`Week off, shift and salary of ${person.name} saved.`, undo);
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
          options={WEEK_OFF_PLANS}
          value={weekOff}
          onChange={(event) => setWeekOff(event.target.value)}
          error={submitted ? weekOffError : undefined}
          hint={[planned && `In ${month}: ${planned}`, before && 'A new choice counts from today'].filter(Boolean).join('. ') || undefined}
        />
        <div className="form-grid leave-dates">
          <TextField
            label="Shift starts"
            type="time"
            value={shiftStart}
            onChange={(event) => setShiftStart(event.target.value)}
            error={submitted ? shiftError : undefined}
          />
          <TextField
            label="Shift ends"
            type="time"
            value={shiftEnd}
            onChange={(event) => setShiftEnd(event.target.value)}
            {...(shift ? { hint: 'New times count from today' } : {})}
          />
        </div>
        <TextField
          label="Salary a month (₹)"
          inputMode="numeric"
          value={salary}
          onChange={(event) => setSalary(event.target.value)}
          error={submitted ? salaryError : undefined}
          {...(before?.salary.length ? { hint: 'A new salary counts from this month' } : {})}
        />
        <TextField
          label="Name on the payslip"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          hint={`Without one it says ${person.name}`}
        />
        <TextField
          label="Count attendance from"
          type="date"
          required
          value={start}
          onChange={(event) => setStart(event.target.value)}
          error={submitted ? startError : undefined}
          hint="Earlier days without a login are not counted or paid"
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
