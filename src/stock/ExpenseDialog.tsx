import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { CheckboxField } from '../components/CheckboxField';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { PAYMENT_METHODS, type Branch } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { FIRST_CATEGORIES, PURCHASES, type Expense } from './expenses';
import { amountFrom } from './lines';
import { newId, useStock } from './StockContext';
import { StockDialog } from './StockDialog';

interface ExpenseDialogProps {
  branch: Branch;
  /** A saved one to correct */
  expense?: Expense;
  /** Last month's rent, to start this month's from */
  like?: Expense;
  onClose: () => void;
}

export function ExpenseDialog({ branch, expense, like, onClose }: ExpenseDialogProps) {
  const { expenses, saveExpense } = useStock();
  const me = useSignedInUser();
  const notify = useNotify();
  const today = toIsoDate(new Date());
  const first = expense ?? like;
  const [category, setCategory] = useState(first?.category ?? '');
  const [amount, setAmount] = useState(first ? String(first.amount) : '');
  const [date, setDate] = useState(expense?.date ?? today);
  const [paidTo, setPaidTo] = useState(first?.paidTo ?? '');
  const [method, setMethod] = useState<string>(expense?.method ?? '');
  const [note, setNote] = useState(expense?.note ?? '');
  const [monthly, setMonthly] = useState(first?.monthly ?? false);
  const [submitted, setSubmitted] = useState(false);

  const known = [...new Set([...FIRST_CATEGORIES, ...expenses.map((item) => item.category)])];
  const typed = category.trim();
  const value = amountFrom(amount);
  const errors = {
    category: !typed
      ? 'Enter what it was for, such as Rent'
      : typed.toLowerCase() === PURCHASES.toLowerCase()
        ? 'Use Record purchase, so the stock goes up too'
        : undefined,
    amount: value ? undefined : 'Enter the amount',
    date: !date ? 'Choose a date' : date > today ? 'This day has not come yet' : undefined,
  };

  const save = () => {
    setSubmitted(true);
    if (Object.values(errors).some(Boolean) || !value) return;
    // "rent" and "Rent" are the same
    const name = known.find((item) => item.toLowerCase() === typed.toLowerCase()) ?? typed;
    const undo = saveExpense({
      id: expense?.id ?? newId(),
      branch: expense?.branch ?? branch,
      date,
      category: name,
      amount: value,
      paidTo: paidTo.trim(),
      method: PAYMENT_METHODS.find((item) => item === method) ?? '',
      note: note.trim(),
      monthly,
      by: expense?.by ?? me.name,
      at: expense?.at ?? new Date().toISOString(),
    });
    notify(`${name}, ${formatRupees(value)} saved.`, undo);
    onClose();
  };

  return (
    <StockDialog
      title={expense ? 'Edit expense' : `Add an expense, ${branch}`}
      saveLabel="Save expense"
      onSave={save}
      onClose={onClose}
    >
      <div className="stock-fields">
        <TextField
          label="What for"
          required
          list="expense-categories"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          error={submitted ? errors.category : undefined}
          hint="Choose one or type a new one"
        />
        <TextField
          label="Amount (₹)"
          required
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          error={submitted ? errors.amount : undefined}
        />
        <TextField
          label="Date"
          type="date"
          required
          max={today}
          value={date}
          onChange={(event) => setDate(event.target.value)}
          error={submitted ? errors.date : undefined}
        />
        <SelectField
          label="Paid by"
          placeholder="Not paid yet"
          options={PAYMENT_METHODS}
          value={method}
          onChange={(event) => setMethod(event.target.value)}
        />
        <TextField label="Paid to" value={paidTo} onChange={(event) => setPaidTo(event.target.value)} />
        <TextField label="Note" value={note} onChange={(event) => setNote(event.target.value)} />
      </div>
      <datalist id="expense-categories">
        {known.map((item) => <option key={item} value={item} />)}
      </datalist>
      <CheckboxField
        label="Comes every month, such as the rent. The CRM then reminds you here"
        checked={monthly}
        onChange={(event) => setMonthly(event.target.checked)}
      />
      <p className="field-hint">Stock purchases and salaries are not typed here. They count by themselves.</p>
    </StockDialog>
  );
}
