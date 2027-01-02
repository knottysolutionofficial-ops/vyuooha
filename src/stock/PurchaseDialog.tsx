import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { PAYMENT_METHODS, type Branch } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { amountFrom, draftsOf, emptyLine, readLines } from './lines';
import { LinesField } from './LinesField';
import { stockIn, tidy, type StockEntry, type StockLine } from './stock';
import { newId, useStock } from './StockContext';
import { StockDialog } from './StockDialog';

interface PurchaseDialogProps {
  branch: Branch;
  /** A saved purchase to correct */
  purchase?: StockEntry;
  /** Rows to start with, from the To buy list */
  wanted?: readonly StockLine[];
  onClose: () => void;
}

/** A bill from a shop. Every row goes into the branch's stock. */
export function PurchaseDialog({ branch, purchase, wanted = [], onClose }: PurchaseDialogProps) {
  const { products, entries, saveEntry } = useStock();
  const me = useSignedInUser();
  const notify = useNotify();
  const today = toIsoDate(new Date());
  const [date, setDate] = useState(purchase?.date ?? today);
  const [supplier, setSupplier] = useState(purchase?.supplier ?? '');
  const [billNo, setBillNo] = useState(purchase?.billNo ?? '');
  const [method, setMethod] = useState<string>(purchase?.method ?? '');
  const [note, setNote] = useState(purchase?.note ?? '');
  const [drafts, setDrafts] = useState(() => {
    const rows = draftsOf(purchase?.lines ?? wanted, products);
    return rows.length > 0 ? rows : [emptyLine()];
  });
  const [submitted, setSubmitted] = useState(false);

  const before = purchase?.lines ?? [];
  const choices = products.filter(({ id, active }) => active || before.some(({ productId }) => productId === id));
  const { lines, errors, ok } = readLines(drafts, products, true);
  const total = tidy(drafts.reduce((sum, { cost }) => sum + (amountFrom(cost) ?? 0), 0));
  const suppliers = [...new Set(entries.flatMap((entry) => entry.supplier || []))].sort();
  const dateError = !date ? 'Choose a date' : date > today ? 'This day has not come yet' : undefined;

  const save = () => {
    setSubmitted(true);
    if (!ok || lines.length === 0 || dateError || !supplier.trim()) return;
    const undo = saveEntry({
      id: purchase?.id ?? newId(),
      kind: 'Purchase',
      date,
      at: purchase?.at ?? new Date().toISOString(),
      branch: purchase?.branch ?? branch,
      by: purchase?.by ?? me.name,
      lines,
      note: note.trim(),
      supplier: supplier.trim(),
      billNo: billNo.trim(),
      method: PAYMENT_METHODS.find((item) => item === method) ?? '',
    });
    notify(`Purchase from ${supplier.trim()} saved. The stock of ${purchase?.branch ?? branch} is updated.`, undo);
    onClose();
  };

  return (
    <StockDialog
      title={purchase ? 'Edit purchase' : `Record a purchase, ${branch}`}
      saveLabel="Save purchase"
      onSave={save}
      onClose={onClose}
    >
      <div className="stock-fields">
        <TextField
          label="Bought from"
          required
          list="stock-suppliers"
          value={supplier}
          onChange={(event) => setSupplier(event.target.value)}
          error={submitted && !supplier.trim() ? 'Enter the shop or supplier' : undefined}
        />
        <TextField
          label="Date"
          type="date"
          required
          max={today}
          value={date}
          onChange={(event) => setDate(event.target.value)}
          error={submitted ? dateError : undefined}
        />
        <TextField label="Bill number" value={billNo} onChange={(event) => setBillNo(event.target.value)} />
        <SelectField
          label="Paid by"
          placeholder="Not paid yet"
          options={PAYMENT_METHODS}
          value={method}
          onChange={(event) => setMethod(event.target.value)}
        />
      </div>
      <datalist id="stock-suppliers">
        {suppliers.map((item) => <option key={item} value={item} />)}
      </datalist>
      <LinesField
        label="Products bought"
        drafts={drafts}
        onChange={setDrafts}
        products={choices}
        stock={stockIn(entries, purchase?.branch ?? branch)}
        errors={submitted ? errors : new Map()}
        buying
      />
      {submitted && ok && lines.length === 0 && (
        <p className="field-error" role="alert">
          Add at least one product
        </p>
      )}
      <p className="stock-total">
        Total <strong>{formatRupees(total)}</strong>
      </p>
      <TextField label="Note" value={note} onChange={(event) => setNote(event.target.value)} />
    </StockDialog>
  );
}
