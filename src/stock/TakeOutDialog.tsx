import { useState } from 'react';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { useUsers } from '../auth/UsersContext';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { BRANCHES, type Branch } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { emptyLine, readLines } from './lines';
import { LinesField } from './LinesField';
import { countText, fullName, stockIn, type EntryKind, type Product } from './stock';
import { newId, useStock } from './StockContext';
import { StockDialog } from './StockDialog';

interface TakeOutDialogProps {
  branch: Branch;
  product?: Product;
  onClose: () => void;
}

/** What leaves the store without a customer: used in the studio, damaged, or sent to the other branch. */
export function TakeOutDialog({ branch, product, onClose }: TakeOutDialogProps) {
  const { products, entries, saveEntry } = useStock();
  const { users } = useUsers();
  const me = useSignedInUser();
  const notify = useNotify();
  const other = BRANCHES.find((item) => item !== branch) ?? branch;
  const reasons: readonly { text: string; kind: EntryKind }[] = [
    { text: 'Used in the studio', kind: 'Taken' },
    { text: 'Damaged, lost or expired', kind: 'Damaged' },
    // Only the manager and MD look after both branches
    ...(can(me, 'manage') ? [{ text: `Send to ${other}`, kind: 'Transfer' } as const] : []),
  ];
  const [reason, setReason] = useState(reasons[0]?.text ?? '');
  const [person, setPerson] = useState('');
  const [note, setNote] = useState('');
  const [drafts, setDrafts] = useState([{ ...emptyLine(), product: product ? fullName(product) : '' }]);
  const [submitted, setSubmitted] = useState(false);

  const kind = reasons.find(({ text }) => text === reason)?.kind ?? 'Taken';
  const stock = stockIn(entries, branch);
  const active = products.filter((item) => item.active);
  const { lines, errors, ok } = readLines(drafts, active);
  const short = active.find(({ id }) => {
    const wanted = lines.filter(({ productId }) => productId === id).reduce((sum, { quantity }) => sum + quantity, 0);
    return wanted > Math.max(0, stock.get(id) ?? 0);
  });
  const people = users
    .filter((user) => user.active && (user.branch === branch || user.branch === 'All'))
    .map(({ name }) => name);

  const save = () => {
    setSubmitted(true);
    if (!ok || lines.length === 0 || short) return;
    const undo = saveEntry({
      id: newId(),
      kind,
      date: toIsoDate(new Date()),
      at: new Date().toISOString(),
      branch,
      ...(kind === 'Transfer' ? { toBranch: other } : {}),
      by: me.name,
      lines: lines.map(({ productId, quantity }) => ({ productId, quantity: -quantity })),
      note: note.trim(),
      ...(kind === 'Taken' && person ? { person } : {}),
    });
    notify(kind === 'Transfer' ? `Sent to ${other}. Both stocks are updated.` : 'Taken out of the stock.', undo);
    onClose();
  };

  return (
    <StockDialog title={`Take out of stock, ${branch}`} saveLabel="Take out" onSave={save} onClose={onClose}>
      <div className="stock-fields">
        <SelectField
          label="Why"
          options={reasons.map(({ text }) => text)}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {kind === 'Taken' && (
          <SelectField
            label="Who took it"
            placeholder="Not one person"
            options={people}
            value={person}
            onChange={(event) => setPerson(event.target.value)}
          />
        )}
      </div>
      <LinesField
        label="Products to take out"
        drafts={drafts}
        onChange={setDrafts}
        products={active}
        stock={stock}
        errors={submitted ? errors : new Map()}
      />
      {submitted && ok && (lines.length === 0 || short) && (
        <p className="field-error" role="alert">
          {short
            ? `There are only ${countText(Math.max(0, stock.get(short.id) ?? 0), short.unit)} of ${fullName(short)}. If that is wrong, the manager can correct it with Count stock.`
            : 'Add at least one product'}
        </p>
      )}
      <p className="field-hint">Items for a customer’s work are written down in Work items, not here.</p>
      <TextField label="Note" value={note} onChange={(event) => setNote(event.target.value)} />
    </StockDialog>
  );
}
