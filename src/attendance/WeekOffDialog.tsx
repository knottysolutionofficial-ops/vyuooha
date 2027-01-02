import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { User } from '../types/user';
import { formatDate } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import { weekOffsOf } from './attendance';
import { dayLabel } from './requestText';

/** The manager or MD moves one week off of a person to another day of the month, also ahead of time. */
export function WeekOffDialog({ staff, onClose }: { staff: readonly User[]; onClose: () => void }) {
  const me = useSignedInUser();
  const book = useAttendance();
  const notify = useNotify();
  const today = useToday();
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(staff.length === 1 ? (staff[0]?.name ?? '') : '');
  const [date, setDate] = useState('');
  const [insteadOf, setInsteadOf] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const person = staff.find((user) => user.name === name);
  const offs = person && date ? weekOffsOf(date.slice(0, 7), person.userId, book) : [];
  const choices = offs.filter((off) => off !== date);
  const replaced = choices.find((off) => dayLabel(off) === insteadOf);
  const nameError = person ? undefined : 'Choose the employee';
  const dateError = !date
    ? 'Choose a date'
    : offs.includes(date)
      ? 'This is already their week off'
      : undefined;
  const insteadError = replaced
    ? undefined
    : person && date && choices.length === 0
      ? 'No week off in this month. Set it in Attendance settings first'
      : 'Choose the week off they work on';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!person || !replaced || dateError) return;
    const undo = book.saveRequest({
      id: `${person.userId}-${date}-${Date.now()}`,
      userId: person.userId,
      kind: 'Change week off',
      from: date,
      to: date,
      insteadOf: replaced,
      reason: '',
      askedOn: today,
      status: 'Approved',
      decidedBy: me.name,
    });
    notify(`Week off of ${person.name} is now ${formatDate(date)}, not ${formatDate(replaced)}.`, undo);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="week-off-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="week-off-title">Change a week off</h2>
        <SelectField
          label="Who"
          required
          placeholder="Choose"
          options={staff.map((user) => user.name)}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={submitted ? nameError : undefined}
        />
        <TextField
          label="New week off"
          type="date"
          required
          value={date}
          onChange={(event) => setDate(event.target.value)}
          error={submitted ? dateError : undefined}
        />
        <SelectField
          label="Instead of"
          required
          placeholder={person && date ? 'Choose' : 'Choose the employee and date first'}
          options={choices.map(dayLabel)}
          value={insteadOf}
          onChange={(event) => setInsteadOf(event.target.value)}
          error={submitted ? insteadError : undefined}
          hint="They work on that day"
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save week off</Button>
        </div>
      </form>
    </dialog>
  );
}
