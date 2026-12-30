import { useEffect, useRef, useState, type FormEvent } from 'react';
import { artistChoices, useUsers } from '../auth/UsersContext';
import { amountsOf, withPayment } from '../billing/bill';
import { AppointmentField } from '../calendar/AppointmentField';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { PriceCalculator } from '../pricing/PriceCalculator';
import { priceOf } from '../pricing/prices';
import { choiceOf, withTattooChoice } from '../pricing/tattooChoice';
import { PAYMENT_METHODS, type IsoDate, type Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { parseAmount } from './leadForm';
import { useLeads } from './LeadsContext';
import { addRemark } from './workflow';

interface BookAppointmentDialogProps {
  lead: Lead;
  /** Given when the booking comes from a call, so the call goes into the remarks. */
  callNote?: string;
  /** Given when the day was already chosen on the calendar. */
  day?: IsoDate;
  time?: string | null;
  onClose: () => void;
}

/** Books an appointment by taking the advance. There is no other way to book one. */
export function BookAppointmentDialog({ lead, callNote, day = '', time: firstTime = null, onClose }: BookAppointmentDialogProps) {
  const { updateLead } = useLeads();
  const { users } = useUsers();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const today = toIsoDate(new Date());
  // The list price comes before the budget, which is only what the customer hoped to pay
  const [total, setTotal] = useState(() => {
    const listed = priceOf(lead.service, choiceOf(lead))?.amount;
    const agreed = lead.bill || lead.actualBudget ? amountsOf(lead).total : 0;
    return String(agreed || listed || amountsOf(lead).total || '');
  });
  const [choice, setChoice] = useState(() => choiceOf(lead));
  const [advance, setAdvance] = useState('');
  const [method, setMethod] = useState<string>('Cash');
  const [paidOn, setPaidOn] = useState(today);
  const [appointment, setAppointment] = useState(
    day || (lead.preferredDate && lead.preferredDate >= today ? lead.preferredDate : ''),
  );
  const [time, setTime] = useState(firstTime ?? '');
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
      ...withTattooChoice(lead, choice, artist),
      artist,
      actualBudget: totalAmount,
      appointmentDate: appointment || null,
      appointmentTime: (appointment && time) || null,
      bookingConfirmedDate: paidOn,
    };
    const change = {
      bill: withPayment(booked, {
        date: paidOn,
        amount: advanceAmount,
        method: PAYMENT_METHODS.find((item) => item === method) ?? 'Cash',
      }),
      ...(callNote === undefined ? {} : { remarks: addRemark(lead, 'Booked', callNote, today) }),
    };
    const undo = updateLead(
      booked,
      change,
      callNote === undefined ? undefined : { outcome: 'Booked', note: callNote },
    );
    const when = appointment ? ` Appointment ${formatDate(appointment)}.` : '';
    notify(`${lead.customerName} is booked. Advance ${formatRupees(advanceAmount)} added to the bill.${when}`, undo);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="book-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <div>
          <h2 id="book-title">Book an appointment for {lead.customerName}</h2>
          <p className="muted">It is booked once the advance is paid.</p>
        </div>
        {!lead.bill && (
          <PriceCalculator
            service={lead.service}
            choice={choice}
            onChange={setChoice}
            onPrice={(amount) => setTotal(String(amount))}
          />
        )}
        <TextField
          label="Total amount (₹)"
          hint={lead.bill ? 'Change it on the bill' : 'Final amount told to the customer'}
          readOnly={lead.bill !== null}
          inputMode="decimal"
          required
          value={total}
          onChange={(event) => setTotal(event.target.value)}
          error={shown.total}
        />
        <TextField
          label="Advance received (₹)"
          hint="Added to the bill"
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
        <AppointmentField
          hint="Leave empty if not fixed yet."
          branch={lead.branch}
          leadId={lead.leadId}
          onPick={setAppointment}
          time={time}
          onTime={setTime}
          min={paidOn}
          value={appointment}
          onChange={(event) => setAppointment(event.target.value)}
          error={shown.appointment}
        />
        <SelectField
          label="Artist"
          hint="They see this customer in their login"
          options={artistChoices(users, lead.branch, artist)}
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
