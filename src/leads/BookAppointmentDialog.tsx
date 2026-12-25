import { useEffect, useRef, useState, type FormEvent } from 'react';
import { artistChoices, useUsers } from '../auth/UsersContext';
import { amountsOf, withPayment } from '../billing/bill';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { PAYMENT_METHODS, type Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { parseAmount } from './leadForm';
import { useLeads } from './LeadsContext';
import { addRemark } from './workflow';

interface BookAppointmentDialogProps {
  lead: Lead;
  /** Given when the booking comes from a call, so the call goes into the remarks. */
  callNote?: string;
  onClose: () => void;
}

/** Books an appointment by taking the advance. There is no other way to book one. */
export function BookAppointmentDialog({ lead, callNote, onClose }: BookAppointmentDialogProps) {
  const { updateLead } = useLeads();
  const { users } = useUsers();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const today = toIsoDate(new Date());
  const [total, setTotal] = useState(String(amountsOf(lead).total || ''));
  const [advance, setAdvance] = useState('');
  const [method, setMethod] = useState<string>('Cash');
  const [paidOn, setPaidOn] = useState(today);
  const [appointment, setAppointment] = useState('');
  const [artist, setArtist] = useState(lead.artist);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const totalAmount = parseAmount(total);
  const advanceAmount = parseAmount(advance);
  const errors = {
    total: totalAmount ? undefined : 'Enter an amount in rupees, such as 2500',
    advance: !advanceAmount
      ? 'Enter the advance they paid'
      : totalAmount && advanceAmount > totalAmount
        ? 'This is more than the total amount'
        : undefined,
    paidOn: !paidOn
      ? 'Choose the day they paid'
      : paidOn > today
        ? 'This cannot be in the future'
        : paidOn < lead.date
          ? `The enquiry came on ${formatDate(lead.date)}, so choose that day or later`
          : undefined,
    appointment:
      appointment && appointment < paidOn ? 'This is before the day they paid' : undefined,
  };
  const shown: Partial<typeof errors> = submitted ? errors : {};

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.values(errors).some(Boolean) || !totalAmount || !advanceAmount) return;
    const booked = {
      ...lead,
      artist,
      actualBudget: totalAmount,
      appointmentDate: appointment || null,
      bookingConfirmedDate: paidOn,
    };
    const undo = updateLead(booked, {
      bill: withPayment(booked, {
        date: paidOn,
        amount: advanceAmount,
        method: PAYMENT_METHODS.find((item) => item === method) ?? 'Cash',
      }),
      // A reminder call on the day. Without a day it stays under "No date" until one is fixed
      followUpDate: appointment || null,
      ...(callNote === undefined ? {} : { remarks: addRemark(lead, 'Booked', callNote, today) }),
    });
    const when = appointment ? ` Appointment ${formatDate(appointment)}.` : '';
    notify(`${lead.customerName} is booked. Advance ${formatRupees(advanceAmount)}.${when}`, undo);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="book-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <div>
          <h2 id="book-title">Book an appointment for {lead.customerName}</h2>
          <p className="muted">It is booked once the advance is paid.</p>
        </div>
        <TextField
          label="Total amount (₹)"
          hint={lead.bill ? 'Comes from the bill' : 'Final amount told to the customer'}
          readOnly={lead.bill !== null}
          inputMode="decimal"
          required
          value={total}
          onChange={(event) => setTotal(event.target.value)}
          error={shown.total}
        />
        <TextField
          label="Advance received (₹)"
          inputMode="decimal"
          required
          value={advance}
          onChange={(event) => setAdvance(event.target.value)}
          error={shown.advance}
        />
        <SelectField
          label="Paid by"
          options={PAYMENT_METHODS}
          value={method}
          onChange={(event) => setMethod(event.target.value)}
        />
        <TextField
          label="Paid on"
          type="date"
          min={lead.date}
          max={today}
          required
          value={paidOn}
          onChange={(event) => setPaidOn(event.target.value)}
          error={shown.paidOn}
        />
        <TextField
          label="Appointment date"
          hint="Also becomes the follow-up date. Leave empty if not fixed yet."
          type="date"
          min={paidOn}
          value={appointment}
          onChange={(event) => setAppointment(event.target.value)}
          error={shown.appointment}
        />
        <SelectField
          label="Artist"
          hint="They see this customer in their login"
          options={artistChoices(users, artist)}
          placeholder="Not chosen yet"
          value={artist}
          onChange={(event) => setArtist(event.target.value)}
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit">Book appointment</Button>
        </div>
      </form>
    </dialog>
  );
}
