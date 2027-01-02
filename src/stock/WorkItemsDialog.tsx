import { useState } from 'react';
import { correctsItems } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { useNotify } from '../layout/NoticeContext';
import { draftsOf, emptyLine, readLines, type LineDraft } from './lines';
import { LinesField } from './LinesField';
import { needsOf, stockIn, type Job, type StockLine } from './stock';
import { newId, useStock } from './StockContext';
import { StockDialog } from './StockDialog';

interface WorkItemsDialogProps {
  job: Job;
  onClose: () => void;
}

export const jobName = ({ service, set }: Job) => (set ? `${service}, ${set}` : service);

/** What one finished work used, and the free aftercare kit. It starts with the service's own list, so
    usually only the needles are added. */
export function WorkItemsDialog({ job, onClose }: WorkItemsDialogProps) {
  const { products, entries, lists, saveEntry } = useStock();
  const me = useSignedInUser();
  const notify = useNotify();
  const before = entries.find(({ jobKey }) => jobKey === job.key);
  const list = needsOf(lists, job.service);
  const startWith = (kit: boolean): LineDraft[] => {
    const saved = before?.lines.filter((line) => Boolean(line.kit) === kit);
    const rows = draftsOf(saved ?? (kit ? list.kit : list.work), products);
    return rows.length > 0 || kit || before ? rows : [emptyLine()];
  };
  const [work, setWork] = useState(() => startWith(false));
  const [kit, setKit] = useState(() => startWith(true));
  const [submitted, setSubmitted] = useState(false);

  const { branch } = job.lead;
  // What this work took before is put back first, so an edit compares with the right number
  const stock = stockIn(entries.filter((entry) => entry !== before), branch);
  const choices = products.filter(
    ({ id, active, reusable }) =>
      (active && !reusable) || before?.lines.some(({ productId }) => productId === id),
  );
  const usedWork = readLines(work, products);
  const usedKit = readLines(kit, products);
  const ok = usedWork.ok && usedKit.ok;

  const save = () => {
    // Someone else may have saved this work while the window was open
    if (before && !correctsItems(me.role)) {
      notify(`${before.by} already entered these items. Only the admin can change them.`);
      onClose();
      return;
    }
    setSubmitted(true);
    if (!ok) return;
    const out = ({ productId, quantity }: StockLine) => ({ productId, quantity: -quantity });
    const undo = saveEntry({
      id: before?.id ?? newId(),
      kind: 'Work',
      date: job.date,
      at: before?.at ?? new Date().toISOString(),
      branch,
      by: me.name,
      lines: [...usedWork.lines.map(out), ...usedKit.lines.map((line) => ({ ...out(line), kit: true as const }))],
      note: '',
      leadId: job.lead.leadId,
      jobKey: job.key,
      ...(job.artist ? { person: job.artist } : {}),
    });
    notify(`Items for ${job.lead.customerName} saved and taken off the stock.`, undo);
    onClose();
  };

  return (
    <StockDialog
      title={`Items used for ${job.lead.customerName}, ${jobName(job)}`}
      saveLabel="Save items"
      onSave={save}
      onClose={onClose}
    >
      <h3>Used for the work</h3>
      <LinesField
        label="Used for the work"
        drafts={work}
        onChange={setWork}
        products={choices}
        stock={stock}
        errors={submitted ? usedWork.errors : new Map()}
      />
      <h3>Aftercare kit for the customer</h3>
      <p className="field-hint">Free with the service. It is taken off the stock and never goes on the bill.</p>
      <LinesField
        label="Aftercare kit"
        drafts={kit}
        onChange={setKit}
        products={choices}
        stock={stock}
        errors={submitted ? usedKit.errors : new Map()}
        addLabel="Add to the kit"
      />
    </StockDialog>
  );
}
