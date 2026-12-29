import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BillSheet } from '../billing/BillSheet';
import { billTotals, reviseBill } from '../billing/bill';
import { billPdf } from '../billing/billPdf';
import { billMessage } from '../billing/billText';
import {
  billToDraft,
  draftToBill,
  draftErrors,
  newItem,
  newPayment,
  NO_CHOICE,
  OTHER_SERVICE,
  serviceOf,
  withService,
  type BillDraft,
  type ItemDraft,
  type PaymentDraft,
} from '../billing/billDraft';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { LeadLink } from '../leads/LeadCells';
import { LeadRoute, useBackPath } from '../leads/LeadRoute';
import { useLeads } from '../leads/LeadsContext';
import { settle } from '../leads/workflow';
import { PriceCalculator } from '../pricing/PriceCalculator';
import { withSaved } from '../pricing/prices';
import { choiceOf, withTattooChoice } from '../pricing/tattooChoice';
import { PAYMENT_METHODS, SERVICES, type Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { canShareFiles, sendFile } from '../utils/whatsapp';

export function BillPage() {
  return <LeadRoute>{(lead) => <BillEditor key={lead.leadId} lead={lead} />}</LeadRoute>;
}

/** What can be typed in a row. Saved rows are closed, so nothing on a bill changes by accident. The first
    row of a new bill comes from the lead, so only its amounts are open. */
type RowState = 'closed' | 'amounts' | 'open';

function rowsOf(lead: Lead): { items: RowState[]; payments: RowState[] } {
  return {
    items: lead.bill ? lead.bill.items.map(() => 'closed') : ['amounts'],
    payments: lead.bill?.payments.map(() => 'closed') ?? [],
  };
}

/** A row as plain text, with a button that opens it to correct a mistake. */
function BillLine({
  title,
  note,
  amount,
  label,
  onEdit,
}: {
  title: string;
  note: ReactNode;
  amount?: string;
  label: string;
  onEdit: () => void;
}) {
  return (
    <div className="bill-line">
      <p>
        <strong>{title}</strong>
        <span className="cell-note">{note}</span>
      </p>
      {amount && <strong>{amount}</strong>}
      <Button className="button-secondary button-small" aria-label={`Edit ${label}`} onClick={onEdit}>
        Edit
      </Button>
    </div>
  );
}

/** Prices, discounts, the redeem offer and payments for one lead, with the bill beside them. */
function BillEditor({ lead }: { lead: Lead }) {
  const { updateLead } = useLeads();
  const notify = useNotify();
  const back = useBackPath(`/leads/${lead.leadId}/view`);
  const [today] = useState(() => toIsoDate(new Date()));
  const [draft, setDraft] = useState(() => billToDraft(lead, today));
  const [rows, setRows] = useState(() => rowsOf(lead));
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [priceChoice, setPriceChoice] = useState(() => choiceOf(lead));

  const allErrors = draftErrors(draft, today);
  const errors = submitted ? allErrors : {};
  const next = draftToBill(draft);
  const totals = billTotals(next);
  const saved =
    lead.bill !== null &&
    JSON.stringify(billToDraft(lead, today)) === JSON.stringify(draft);

  const change = (patch: Partial<BillDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const changeItem = (index: number, patch: Partial<ItemDraft>) =>
    // Two changes can come at once: the calculator's choice and its price
    setDraft((current) => ({
      ...current,
      items: current.items.map((item, at) => (at === index ? { ...item, ...patch } : item)),
    }));
  const changePayment = (index: number, patch: Partial<PaymentDraft>) =>
    change({
      payments: draft.payments.map((item, at) => (at === index ? { ...item, ...patch } : item)),
    });

  const openRow = (kind: 'items' | 'payments', index: number) =>
    setRows({ ...rows, [kind]: rows[kind].map((state, at) => (at === index ? 'open' : state)) });
  const addRow = (kind: 'items' | 'payments') =>
    setRows({ ...rows, [kind]: [...rows[kind], 'open'] });
  const removeRow = (kind: 'items' | 'payments', index: number) =>
    setRows({ ...rows, [kind]: rows[kind].filter((_, at) => at !== index) });

  const send = async () => {
    if (!lead.bill) return;
    setSending(true);
    try {
      const file = await billPdf(lead, lead.bill);
      const result = await sendFile(file, lead.whatsapp, billMessage(lead, lead.bill));
      if (result === 'chat opened') notify(`${file.name} is downloaded. Attach it in the WhatsApp chat. The message is already typed.`);
      if (result === 'chat blocked') {
        notify(`${file.name} is downloaded, but the browser blocked WhatsApp. Allow pop-ups for the CRM.`);
      }
    } catch {
      notify('The PDF could not be made. Try again, or use Print bill.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(allErrors).length > 0) return;
    const bill = reviseBill(lead.bill, next);
    updateLead(withTattooChoice(lead, priceChoice), { bill });
    setDraft(billToDraft({ ...lead, bill }, today));
    setRows(rowsOf({ ...lead, bill }));
    setSubmitted(false);
    const { bookingStatus } = settle({ ...lead, bill });
    const moved =
      bookingStatus === lead.bookingStatus
        ? ''
        : bookingStatus === 'Completed'
          ? ' Fully paid, so the booking is Completed.'
          : bookingStatus === 'Pending'
            ? ' Nothing is paid now, so the appointment is no longer booked.'
            : lead.bookingStatus === 'Pending'
              ? ' The advance is paid, so the appointment is booked.'
              : ' A balance is left, so the booking is open again.';
    notify(
      lead.bill && bill.revision > lead.bill.revision
        ? `Bill saved. The bill given earlier is no longer valid, so give the new one.${moved}`
        : `Bill saved.${moved}`,
    );
  };

  return (
    <>
      <div className="page-title no-print">
        <h1>Bill for {lead.customerName}</h1>
        <p>
          {lead.leadId}. <Link to={back}>Back</Link> ·{' '}
          <LeadLink lead={lead} page="view">
            View details
          </LeadLink>
        </p>
      </div>
      <div className="bill-layout">
        <form className="lead-form no-print" onSubmit={handleSubmit} noValidate autoComplete="off">
          <Card title="Services" description="Tattoo, removal, piercing or anything else">
            {draft.items.map((item, index) => {
              const label = `service ${index + 1}`;
              const state = rows.items[index];
              // The first line is the one the lead came for, so its style and size are kept on the lead
              const service = serviceOf(item) ?? (index === 0 && !item.other ? lead.service : undefined);
              const isLeads = index === 0 && service === lead.service;
              const choice = isLeads ? priceChoice : (item.choice ?? NO_CHOICE);
              const line = (
                <BillLine
                  title={item.description}
                  note={
                    state === 'closed' && Number(item.discount) > 0
                      ? `${formatDate(item.date)}. Price ${formatRupees(Number(item.price))}, discount ${formatRupees(Number(item.discount))}`
                      : formatDate(item.date)
                  }
                  {...(state === 'closed'
                    ? { amount: formatRupees(Number(item.price) - Number(item.discount)) }
                    : {})}
                  label={label}
                  onEdit={() => openRow('items', index)}
                />
              );
              if (state === 'closed') return <div key={index} className="bill-row">{line}</div>;
              return (
                <fieldset key={index} className="bill-row">
                  <legend className="sr-only">Service {index + 1}</legend>
                  {state === 'amounts' ? (
                    line
                  ) : (
                    <>
                  <SelectField
                    label="Service"
                    aria-label={`Name of ${label}`}
                    required
                    options={[
                      ...withSaved(SERVICES, item.other ? '' : item.description),
                      OTHER_SERVICE,
                    ]}
                    placeholder="Choose"
                    value={item.other ? OTHER_SERVICE : item.description}
                    onChange={(event) => changeItem(index, withService(item, event.target.value, choice))}
                    error={item.other ? undefined : errors[`items.${index}.description`]}
                  />
                  <TextField
                    label="Work date"
                    aria-label={`Date of ${label}`}
                    type="date"
                    required
                    value={item.date}
                    onChange={(event) => changeItem(index, { date: event.target.value })}
                    error={errors[`items.${index}.date`]}
                  />
                  {item.other && (
                    <div className="span-all">
                      <TextField
                        label="What is it?"
                        aria-label={`Other name of ${label}`}
                        required
                        value={item.description}
                        onChange={(event) => changeItem(index, { description: event.target.value })}
                        error={errors[`items.${index}.description`]}
                      />
                    </div>
                  )}
                    </>
                  )}
                  <TextField
                    label="Price (₹)"
                    aria-label={`Price of ${label}`}
                    inputMode="decimal"
                    required
                    value={item.price}
                    onChange={(event) => changeItem(index, { price: event.target.value })}
                    error={errors[`items.${index}.price`]}
                  />
                  <TextField
                    label="Discount (₹)"
                    aria-label={`Discount on ${label}`}
                    inputMode="decimal"
                    value={item.discount}
                    onChange={(event) => changeItem(index, { discount: event.target.value })}
                    error={errors[`items.${index}.discount`]}
                  />
                  {service && (
                    <PriceCalculator
                      service={service}
                      choice={choice}
                      onChange={(next) =>
                        isLeads ? setPriceChoice(next) : changeItem(index, { choice: next })
                      }
                      onPrice={(amount) => changeItem(index, { price: String(amount) })}
                    />
                  )}
                  {draft.items.length > 1 && (
                    <button
                      type="button"
                      className="text-button"
                      aria-label={`Remove ${label}`}
                      onClick={() => {
                        change({ items: draft.items.filter((_, at) => at !== index) });
                        removeRow('items', index);
                      }}
                    >
                      Remove
                    </button>
                  )}
                </fieldset>
              );
            })}
            <Button
              className="button-secondary button-small"
              onClick={() => {
                change({ items: [...draft.items, newItem(today)] });
                addRow('items');
              }}
            >
              Add another service
            </Button>
          </Card>

          <Card title="Redeem offer">
            <div className="form-grid">
              <TextField
                label="Offer (% of the actual amount)"
                hint={`Takes ${formatRupees(totals.offer)} off now. It goes up when a service is added.`}
                inputMode="decimal"
                value={draft.offerPercent}
                onChange={(event) => change({ offerPercent: event.target.value })}
                error={errors.offerPercent}
              />
            </div>
          </Card>

          <Card title="Payments" description={`Balance ${formatRupees(totals.balance)}`}>
            {draft.payments.map((payment, index) => {
              const label = `payment ${index + 1}`;
              if (rows.payments[index] === 'closed') {
                return (
                  <div key={index} className="bill-row">
                    <BillLine
                      title={formatDate(payment.date)}
                      note={payment.method}
                      amount={formatRupees(Number(payment.amount))}
                      label={label}
                      onEdit={() => openRow('payments', index)}
                    />
                  </div>
                );
              }
              return (
                <fieldset key={index} className="bill-row">
                  <legend className="sr-only">Payment {index + 1}</legend>
                  <TextField
                    label="Amount (₹)"
                    aria-label={`Amount of ${label}`}
                    inputMode="decimal"
                    required
                    value={payment.amount}
                    onChange={(event) => changePayment(index, { amount: event.target.value })}
                    error={errors[`payments.${index}.amount`]}
                  />
                  <TextField
                    label="Paid on"
                    aria-label={`Date of ${label}`}
                    type="date"
                    max={today}
                    required
                    value={payment.date}
                    onChange={(event) => changePayment(index, { date: event.target.value })}
                    error={errors[`payments.${index}.date`]}
                  />
                  <SelectField
                    label="Method"
                    aria-label={`Method of ${label}`}
                    options={PAYMENT_METHODS}
                    value={payment.method}
                    onChange={(event) => changePayment(index, { method: event.target.value })}
                  />
                  <button
                    type="button"
                    className="text-button"
                    aria-label={`Remove ${label}`}
                    onClick={() => {
                      change({ payments: draft.payments.filter((_, at) => at !== index) });
                      removeRow('payments', index);
                    }}
                  >
                    Remove
                  </button>
                </fieldset>
              );
            })}
            <Button
              className="button-secondary button-small"
              onClick={() => {
                change({ payments: [...draft.payments, newPayment(today, totals.balance)] });
                addRow('payments');
              }}
            >
              Add payment
            </Button>
          </Card>

          <div className="form-actions">
            <Button type="submit">Save bill</Button>
          </div>
        </form>

        <div className="bill-side">
          <BillSheet lead={lead} bill={saved && lead.bill ? lead.bill : reviseBill(lead.bill, next)} />
          <div className="no-print">
            <div className="bill-actions">
              <Button disabled={!saved} onClick={() => window.print()}>
                Print bill
              </Button>
              <Button className="button-secondary" disabled={!saved || sending} onClick={send}>
                <Icon name="whatsapp" size={18} /> Send on WhatsApp
              </Button>
            </div>
            <p className="field-hint">
              {saved
                ? canShareFiles()
                  ? `Send makes the bill PDF. Choose WhatsApp, then ${lead.customerName} (${lead.whatsapp}).`
                  : `Send makes the bill PDF, downloads it and opens the chat with ${lead.whatsapp}, with a short message typed. Attach the PDF there.`
                : 'Save the bill before printing or sending it.'}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
