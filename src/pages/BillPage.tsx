import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BillSheet } from '../billing/BillSheet';
import { billTotals, reviseBill } from '../billing/bill';
import {
  billToDraft,
  draftToBill,
  draftErrors,
  newItem,
  newPayment,
  type BillDraft,
  type ItemDraft,
  type PaymentDraft,
} from '../billing/billDraft';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { LeadLink } from '../leads/LeadCells';
import { LeadRoute, useBackPath } from '../leads/LeadRoute';
import { useLeads } from '../leads/LeadsContext';
import { settle } from '../leads/workflow';
import { PAYMENT_METHODS, type Lead } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';

export function BillPage() {
  return <LeadRoute>{(lead) => <BillEditor key={lead.leadId} lead={lead} />}</LeadRoute>;
}

/** Prices, discounts, the redeem offer and payments for one lead, with the bill beside them. */
function BillEditor({ lead }: { lead: Lead }) {
  const { updateLead } = useLeads();
  const notify = useNotify();
  const back = useBackPath(`/leads/${lead.leadId}/view`);
  const [today] = useState(() => toIsoDate(new Date()));
  const [draft, setDraft] = useState(() => billToDraft(lead, today));
  const [submitted, setSubmitted] = useState(false);

  const allErrors = draftErrors(draft, today);
  const errors = submitted ? allErrors : {};
  const next = draftToBill(draft);
  const totals = billTotals(next);
  const saved =
    lead.bill !== null &&
    JSON.stringify(billToDraft(lead, today)) === JSON.stringify(draft);

  const change = (patch: Partial<BillDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const changeItem = (index: number, patch: Partial<ItemDraft>) =>
    change({ items: draft.items.map((item, at) => (at === index ? { ...item, ...patch } : item)) });
  const changePayment = (index: number, patch: Partial<PaymentDraft>) =>
    change({
      payments: draft.payments.map((item, at) => (at === index ? { ...item, ...patch } : item)),
    });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(allErrors).length > 0) return;
    const bill = reviseBill(lead.bill, next);
    updateLead(lead, { bill });
    setDraft(billToDraft({ ...lead, bill }, today));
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
              return (
                <fieldset key={index} className="bill-row">
                  <legend className="sr-only">Service {index + 1}</legend>
                  <TextField
                    label="Service"
                    aria-label={`Name of ${label}`}
                    required
                    value={item.description}
                    onChange={(event) => changeItem(index, { description: event.target.value })}
                    error={errors[`items.${index}.description`]}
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
                  {draft.items.length > 1 && (
                    <button
                      type="button"
                      className="text-button"
                      aria-label={`Remove ${label}`}
                      onClick={() => change({ items: draft.items.filter((_, at) => at !== index) })}
                    >
                      Remove
                    </button>
                  )}
                </fieldset>
              );
            })}
            <Button
              className="button-secondary button-small"
              onClick={() => change({ items: [...draft.items, newItem(today)] })}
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
                    onClick={() =>
                      change({ payments: draft.payments.filter((_, at) => at !== index) })
                    }
                  >
                    Remove
                  </button>
                </fieldset>
              );
            })}
            <Button
              className="button-secondary button-small"
              onClick={() =>
                change({ payments: [...draft.payments, newPayment(today, totals.balance)] })
              }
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
            <Button disabled={!saved} onClick={() => window.print()}>
              Print bill
            </Button>
            {!saved && <p className="field-hint">Save the bill before printing it.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
