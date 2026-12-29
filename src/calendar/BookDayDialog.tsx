import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { BookAppointmentDialog } from '../leads/BookAppointmentDialog';
import type { IsoDate, Lead } from '../types/lead';
import { formatDate, formatTime } from '../utils/dates';
import { appointmentsByDay, canBeBooked, whoComes } from './appointments';

interface BookDayDialogProps {
  day: IsoDate;
  /** Given when a time was clicked in the week. */
  time?: string | null;
  leads: readonly Lead[];
  onClose: () => void;
}

const nameOf = (lead: Lead) => `${lead.customerName}, ${lead.leadId}, ${lead.mobile}`;

/** Books a day chosen on the calendar: first the customer, then the advance. */
export function BookDayDialog({ day, time = null, leads, onClose }: BookDayDialogProps) {
  const { pathname, search } = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const choices = canBeBooked(leads);
  const sameDay = appointmentsByDay(leads).get(day) ?? [];
  const [chosen, setChosen] = useState('');
  const [booking, setBooking] = useState<Lead | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const at = time ? `, ${formatTime(time)}` : '';

  if (booking) return <BookAppointmentDialog lead={booking} day={day} time={time} onClose={onClose} />;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setBooking(choices.find((lead) => nameOf(lead) === chosen) ?? null);
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="book-day-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="book-day-title">Book on {formatDate(day)}{at}</h2>
        {sameDay.length > 0 && (
          <p className="booked-note">Already booked on this day: {whoComes(sameDay)}</p>
        )}
        <SelectField
          label="Customer"
          required
          options={choices.map(nameOf)}
          placeholder="Choose a customer"
          value={chosen}
          onChange={(event) => setChosen(event.target.value)}
          error={submitted && !chosen ? 'Choose a customer' : undefined}
        />
        <Link
          className="button button-secondary"
          to={`/leads/new?day=${day}${time ? `&time=${time}` : ''}`}
          state={{ from: pathname + search }}
        >
          New customer, not in the list
        </Link>
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit">Next: advance payment</Button>
        </div>
      </form>
    </dialog>
  );
}
