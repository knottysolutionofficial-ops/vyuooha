import { useEffect, useRef, useState, type FormEvent } from 'react';
import { amountsOf } from '../billing/bill';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { artistChoices, useUsers } from '../auth/UsersContext';
import { useNotify } from '../layout/NoticeContext';
import { parseAmount } from '../leads/leadForm';
import { useLeads } from '../leads/LeadsContext';
import { PAYMENT_METHODS } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { addSitting, openSets, type RemovalLead } from './sittings';

/** Saves the next removal set on the customer's existing lead. */
export function AddSetDialog({ lead, onClose }: { lead: RemovalLead; onClose: () => void }) {
  const { replaceLead } = useLeads();
  const { users } = useUsers();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const today = toIsoDate(new Date());
  const sets = openSets(lead);
  const last = lead.sittings.at(-1);
  const [setName, setSetName] = useState<string>(sets[0] ?? '');
  const [date, setDate] = useState(today);
  const [artist, setArtist] = useState(lead.artist);
  const [price, setPrice] = useState('');
  const [paid, setPaid] = useState('');
  const [method, setMethod] = useState<string>('Cash');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const set = sets.find((item) => item === setName);
  const amount = price ? parseAmount(price) : 0;
  const paidAmount = paid ? parseAmount(paid) : 0;
  const due = Math.max(amountsOf(lead).balance, 0) + (amount ?? 0);
  const paidError =
    paidAmount === null
      ? 'Enter an amount in rupees, such as 2500'
      : paidAmount > due
        ? `Only ${formatRupees(due)} is due`
        : undefined;
  const dateError = !date
    ? 'Choose the date'
    : date > today
      ? 'This cannot be in the future'
      : last && date < last.date
        ? `${last.set} was on ${formatDate(last.date)}, so choose that day or later`
        : date < lead.date
          ? `The enquiry came on ${formatDate(lead.date)}, so choose that day or later`
          : undefined;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!set || dateError || amount === null || paidError) return;
    const payment = paidAmount
      ? {
          date,
          amount: paidAmount,
          method: PAYMENT_METHODS.find((item) => item === method) ?? 'Cash',
        }
      : undefined;
    const undo = replaceLead(addSitting(lead, { set, date, artist }, amount, payment));
    const left = due - (paidAmount ?? 0);
    notify(
      `${lead.customerName}: ${set} saved on ${lead.leadId}.${left > 0 ? ` Balance ${formatRupees(left)}.` : ''}`,
      undo,
    );
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="add-set-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <div>
          <h2 id="add-set-title">Add a set for {lead.customerName}</h2>
          <p className="muted">
            {lead.leadId}. {last ? `Last: ${last.set}, ${formatDate(last.date)}` : 'No set done yet'}
          </p>
        </div>
        <SelectField
          label="Set"
          options={sets}
          required
          value={setName}
          onChange={(event) => setSetName(event.target.value)}
        />
        <TextField
          label="Date done"
          type="date"
          max={today}
          required
          value={date}
          onChange={(event) => setDate(event.target.value)}
          error={submitted ? dateError : undefined}
        />
        <SelectField
          label="Artist"
          options={artistChoices(users, lead.branch, artist)}
          placeholder="Not set"
          value={artist}
          onChange={(event) => setArtist(event.target.value)}
        />
        <TextField
          label="Price (₹)"
          hint="Added to this customer's bill. Leave empty if already included."
          inputMode="decimal"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          error={submitted && amount === null ? 'Enter an amount in rupees, such as 2500' : undefined}
        />
        <TextField
          label="Paid now (₹)"
          hint={`${formatRupees(due)} due. Completed only when nothing is left.`}
          inputMode="decimal"
          value={paid}
          onChange={(event) => setPaid(event.target.value)}
          error={submitted ? paidError : undefined}
        />
        <SelectField
          label="Paid by"
          options={PAYMENT_METHODS}
          value={method}
          onChange={(event) => setMethod(event.target.value)}
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save set</Button>
        </div>
      </form>
    </dialog>
  );
}
