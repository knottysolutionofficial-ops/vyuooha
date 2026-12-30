import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { ChoiceField } from '../components/ChoiceField';
import { QuickDates } from '../components/QuickDates';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { Lead } from '../types/lead';
import { addDays, formatDate, toIsoDate } from '../utils/dates';
import { BookAppointmentDialog } from './BookAppointmentDialog';
import { useLeads } from './LeadsContext';
import { CALL_OUTCOMES, lastRemark, logCall } from './workflow';

/** Records one call: the outcome moves the lead on and sets when to call next. */
export function LogCallDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { updateLead } = useLeads();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const [outcomeText, setOutcome] = useState('');
  const [nextDate, setNextDate] = useState(() => toIsoDate(addDays(new Date(), 1)));
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [booking, setBooking] = useState(false);

  const today = toIsoDate(new Date());
  const outcome = CALL_OUTCOMES.find((item) => item === outcomeText);
  const needsDate = outcome !== 'Not interested' && outcome !== 'Booked';
  const dateError = !nextDate
    ? 'Choose the next follow-up date'
    : nextDate < today
      ? 'The next follow-up cannot be in the past'
      : undefined;

  useEffect(() => dialog.current?.showModal(), []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!outcome || (needsDate && dateError)) return;
    if (outcome === 'Booked') {
      setBooking(true);
      return;
    }
    const patch = logCall(lead, outcome, nextDate, note, today);
    const undo = updateLead(lead, patch, { outcome, note });
    const next = patch.followUpDate ? ` Next follow-up ${formatDate(patch.followUpDate)}.` : '';
    notify(`${lead.customerName} is now ${patch.leadStatus}.${next}`, undo);
    onClose();
  };

  if (booking) return <BookAppointmentDialog lead={lead} callNote={note} onClose={onClose} />;

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="log-call-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <div>
          <h2 id="log-call-title">Log call with {lead.customerName}</h2>
          <p className="muted">
            {lead.leadStatus}
            {lead.remarks && `. Last remark: ${lastRemark(lead)}`}
          </p>
        </div>
        <ChoiceField
          label="Outcome"
          name="outcome"
          // Someone who has paid the advance is booked already
          options={CALL_OUTCOMES.filter((item) => item !== 'Booked' || lead.bookingStatus === 'Pending')}
          required
          value={outcomeText}
          onChange={(event) => setOutcome(event.target.value)}
          error={submitted && !outcome ? 'Choose what happened' : undefined}
        />
        {needsDate && (
          <div>
            <TextField
              label="Next follow-up date"
              type="date"
              min={today}
              required
              value={nextDate}
              onChange={(event) => setNextDate(event.target.value)}
              error={submitted ? dateError : undefined}
            />
            <QuickDates onPick={setNextDate} />
          </div>
        )}
        <TextField
          label="Note"
          hint="Added to the remarks with today's date"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{outcome === 'Booked' ? 'Next: advance payment' : 'Save call'}</Button>
        </div>
      </form>
    </dialog>
  );
}
