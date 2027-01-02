import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { ChoiceField } from '../components/ChoiceField';
import { SelectField } from '../components/SelectField';
import { TextAreaField } from '../components/TextAreaField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { daysBetween } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import { costOf, HALVES, REQUEST_KINDS, weekOffsOf, type LeaveRequest } from './attendance';
import { costText, dayLabel } from './requestText';

const LONGEST = 31;

/** Asks the manager for leave, a half day, or a week off on another day. */
export function LeaveDialog({ onClose }: { onClose: () => void }) {
  const me = useSignedInUser();
  const book = useAttendance();
  const notify = useNotify();
  const today = useToday();
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<string>('Leave');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState('');
  const [part, setPart] = useState<string>(HALVES[0]);
  const [insteadOf, setInsteadOf] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const last = kind === 'Leave' && to ? to : from;
  const offs = from ? weekOffsOf(from.slice(0, 7), me.userId, book) : [];
  const worked = (date: string) => book.days.some((day) => day.userId === me.userId && day.date === date && day.login);
  // A week off already taken cannot move any more
  const choices = offs.filter((date) => date !== from && (date >= today || worked(date)));
  const chosen = choices.find((date) => dayLabel(date) === insteadOf);

  const clash = book.requests.some(
    (item) => item.userId === me.userId && item.status !== 'Not approved' && item.from <= last && from <= item.to,
  );
  const fromError = !from
    ? 'Choose a date'
    : clash
      ? 'You already have a request for this time'
      : kind === 'Change week off' && offs.includes(from)
        ? 'This is already your week off'
        : undefined;
  const toError =
    last < from
      ? 'Choose a day after the first one'
      : from && daysBetween(from, last) >= LONGEST
        ? `Ask for at most ${LONGEST} days at once`
        : undefined;
  const insteadError = chosen
    ? undefined
    : choices.length === 0
      ? 'You have no week off left to move in this month'
      : 'Choose the week off you will work on';
  const reasonError = reason.trim() ? undefined : 'Enter the reason';
  const wrong =
    fromError || reasonError || (kind === 'Leave' && toError) || (kind === 'Change week off' && insteadError);

  const request: LeaveRequest = {
    id: `${me.userId}-${from}-${Date.now()}`,
    userId: me.userId,
    kind: REQUEST_KINDS.find((item) => item === kind) ?? 'Leave',
    from,
    to: last,
    ...(kind === 'Half day' ? { part: HALVES.find((item) => item === part) ?? HALVES[0] } : {}),
    ...(kind === 'Change week off' && chosen ? { insteadOf: chosen } : {}),
    reason: reason.trim(),
    askedOn: today,
    status: 'Waiting',
    decidedBy: null,
  };
  const cost = from && !fromError && !toError ? costOf(request, today, me, book) : null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (wrong) return;
    const undo = book.saveRequest(request);
    notify('Request sent. It counts once it is approved.', undo);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="leave-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="leave-title">Ask for leave</h2>
        <ChoiceField
          label="What"
          name="kind"
          required
          options={REQUEST_KINDS}
          value={kind}
          onChange={(event) => setKind(event.target.value)}
        />
        <div className="form-grid leave-dates">
          <TextField
            label={kind === 'Leave' ? 'First day' : kind === 'Half day' ? 'Day' : 'New week off'}
            type="date"
            required
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            error={submitted || clash ? fromError : undefined}
          />
          {kind === 'Leave' && (
            <TextField
              label="Last day"
              type="date"
              min={from}
              value={to}
              onChange={(event) => setTo(event.target.value)}
              error={submitted ? toError : undefined}
              hint="Leave empty for one day"
            />
          )}
          {kind === 'Change week off' && (
            <SelectField
              label="Instead of"
              required
              placeholder="Choose"
              options={choices.map(dayLabel)}
              value={insteadOf}
              onChange={(event) => setInsteadOf(event.target.value)}
              error={submitted ? insteadError : undefined}
            />
          )}
        </div>
        {kind === 'Half day' && (
          <ChoiceField
            label="Away in the"
            name="part"
            required
            options={HALVES}
            value={part}
            onChange={(event) => setPart(event.target.value)}
          />
        )}
        <TextAreaField
          label="Reason"
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={submitted ? reasonError : undefined}
        />
        {cost && (cost.days > 0 || cost.sandwich.length > 0) && (
          <p className="muted" role="status">
            Counts as leave without pay: {costText(cost)}.
          </p>
        )}
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Send request</Button>
        </div>
      </form>
    </dialog>
  );
}
