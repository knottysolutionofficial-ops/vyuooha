import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { parseAmount } from './leadForm';
import { useLeads } from './LeadsContext';

/** Confirms a booking: the day it was made, the day the customer comes and the final amount. */
export function ConfirmBookingDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { updateLead } = useLeads();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const today = toIsoDate(new Date());
  const [bookedOn, setBookedOn] = useState(today);
  const [appointment, setAppointment] = useState(lead.appointmentDate ?? '');
  const [amount, setAmount] = useState(String(lead.actualBudget ?? lead.budget));
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const bookedOnError = !bookedOn
    ? 'Choose the day they booked'
    : bookedOn > today
      ? 'This cannot be in the future'
      : bookedOn < lead.date
        ? `The enquiry came on ${formatDate(lead.date)}, so choose that day or later`
        : undefined;
  const appointmentError =
    appointment && appointment < bookedOn ? 'This is before the day they booked' : undefined;
  const amountError =
    amount && parseAmount(amount) === null
      ? 'Enter an amount in rupees, such as 2500'
      : undefined;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (bookedOnError || appointmentError || amountError) return;
    const undo = updateLead(lead, {
      bookingStatus: 'Confirmed',
      leadStatus: 'Appointment Booked',
      bookingConfirmedDate: bookedOn,
      appointmentDate: appointment || null,
      actualBudget: parseAmount(amount),
    });
    const when = appointment ? ` Appointment ${formatDate(appointment)}.` : '';
    notify(`${lead.customerName}: booking is now Confirmed.${when}`, undo);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="confirm-booking-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <div>
          <h2 id="confirm-booking-title">Confirm booking for {lead.customerName}</h2>
          <p className="muted">Enquiry came on {formatDate(lead.date)}</p>
        </div>
        <TextField
          label="Booked on"
          hint="The day the customer confirmed"
          type="date"
          min={lead.date}
          max={today}
          required
          value={bookedOn}
          onChange={(event) => setBookedOn(event.target.value)}
          error={submitted ? bookedOnError : undefined}
        />
        <TextField
          label="Appointment date"
          hint="The day the customer will come. Leave empty if not fixed yet."
          type="date"
          min={bookedOn}
          value={appointment}
          onChange={(event) => setAppointment(event.target.value)}
          error={submitted ? appointmentError : undefined}
        />
        <TextField
          label="Actual budget (₹)"
          hint={lead.bill ? 'Comes from the bill' : 'Final amount told to the customer'}
          readOnly={lead.bill !== null}
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          error={submitted ? amountError : undefined}
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit">Confirm booking</Button>
        </div>
      </form>
    </dialog>
  );
}
