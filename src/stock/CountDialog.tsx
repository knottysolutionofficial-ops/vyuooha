import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { Branch } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { amountFrom } from './lines';
import { ProductPicture } from './ProductPicture';
import { countText, fullName, stockIn, tidy } from './stock';
import { newId, useStock } from './StockContext';
import { StockDialog } from './StockDialog';

/** The manager or MD counts the shelf. Only the products with a number typed in are corrected. */
export function CountDialog({ branch, onClose }: { branch: Branch; onClose: () => void }) {
  const { products, entries, saveEntry } = useStock();
  const me = useSignedInUser();
  const notify = useNotify();
  const [group, setGroup] = useState('');
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const stock = stockIn(entries, branch);
  const active = products.filter((item) => item.active);
  const groups = [...new Set(active.map(({ category }) => category))];
  const filled = active.filter(({ id }) => typed[id]?.trim());
  const wrong = filled.filter(({ id }) => amountFrom(typed[id] ?? '') === null);
  // A mistake in another group must not stay hidden
  const shown = active.filter((item) => !group || item.category === group || (submitted && wrong.includes(item)));

  const save = () => {
    setSubmitted(true);
    if (wrong.length > 0 || filled.length === 0) return;
    const lines = filled.flatMap(({ id }) => {
      const have = stock.get(id);
      const change = tidy((amountFrom(typed[id] ?? '') ?? 0) - (have ?? 0));
      // Nothing to correct, but a first count of 0 is still a count
      return change === 0 && have !== undefined ? [] : [{ productId: id, quantity: change }];
    });
    if (lines.length === 0) {
      notify('The count is the same as the stock. Nothing to correct.');
    } else {
      const undo = saveEntry({
        id: newId(),
        kind: 'Count',
        date: toIsoDate(new Date()),
        at: new Date().toISOString(),
        branch,
        by: me.name,
        lines,
        note: note.trim(),
      });
      notify(`Stock of ${branch} corrected for ${lines.length} ${lines.length === 1 ? 'product' : 'products'}.`, undo);
    }
    onClose();
  };

  return (
    <StockDialog title={`Count stock, ${branch}`} saveLabel="Save count" onSave={save} onClose={onClose}>
      <p>Count the shelf and type what is really there. Leave a product empty when you did not count it.</p>
      <SelectField
        label="Group"
        placeholder="All groups"
        options={groups}
        value={group}
        onChange={(event) => setGroup(event.target.value)}
      />
      <ul className="count-list">
        {shown.map((product) => {
          const have = stock.get(product.id);
          return (
            <li key={product.id}>
              <ProductPicture product={product} size={36} />
              <div>
                <strong>{fullName(product)}</strong>
                <span className="cell-note">
                  {have === undefined ? 'Not counted yet' : `CRM says ${countText(have, product.unit)}`}
                </span>
              </div>
              <div className="field">
                <input
                  aria-label={`Counted ${fullName(product)}`}
                  aria-invalid={submitted && wrong.includes(product) ? true : undefined}
                  inputMode="decimal"
                  value={typed[product.id] ?? ''}
                  onChange={(event) => setTyped({ ...typed, [product.id]: event.target.value })}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {submitted && (wrong.length > 0 || filled.length === 0) && (
        <p className="field-error" role="alert">
          {wrong.length > 0
            ? `Enter a number for ${wrong.map(fullName).join(', ')}`
            : 'Type the count of at least one product'}
        </p>
      )}
      <TextField
        label="Note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        hint="Why it was different, if you know"
      />
    </StockDialog>
  );
}
