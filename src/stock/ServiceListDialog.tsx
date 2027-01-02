import { useState } from 'react';
import { useNotify } from '../layout/NoticeContext';
import type { Service } from '../types/lead';
import { draftsOf, emptyLine, readLines } from './lines';
import { LinesField } from './LinesField';
import { needsOf } from './stock';
import { useStock } from './StockContext';
import { StockDialog } from './StockDialog';

/** What a service normally needs. New works start with it, and it can be changed for each work. */
export function ServiceListDialog({ service, onClose }: { service: Service; onClose: () => void }) {
  const { products, lists, saveList } = useStock();
  const notify = useNotify();
  const list = needsOf(lists, service);
  const [work, setWork] = useState(() => {
    const rows = draftsOf(list.work, products);
    return rows.length > 0 ? rows : [emptyLine()];
  });
  const [kit, setKit] = useState(() => {
    const rows = draftsOf(list.kit, products);
    return rows.length > 0 ? rows : [emptyLine()];
  });
  const [submitted, setSubmitted] = useState(false);
  const choices = products.filter(({ active, reusable }) => active && !reusable);
  const forWork = readLines(work, products);
  const forKit = readLines(kit, products);

  const save = () => {
    setSubmitted(true);
    if (!forWork.ok || !forKit.ok) return;
    notify(`List for ${service} saved.`, saveList(service, { work: forWork.lines, kit: forKit.lines }));
    onClose();
  };

  return (
    <StockDialog title={`What one ${service.toLowerCase()} needs`} saveLabel="Save list" onSave={save} onClose={onClose}>
      <h3>Always used for the work</h3>
      <p className="field-hint">Such as gloves and ink cups. Needle sizes differ, so they are added for each work.</p>
      <LinesField
        label="Always used for the work"
        drafts={work}
        onChange={setWork}
        products={choices}
        errors={submitted ? forWork.errors : new Map()}
      />
      <h3>Free aftercare kit</h3>
      <LinesField
        label="Free aftercare kit"
        drafts={kit}
        onChange={setKit}
        products={choices}
        errors={submitted ? forKit.errors : new Map()}
        addLabel="Add to the kit"
      />
    </StockDialog>
  );
}
