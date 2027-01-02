import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CheckboxField } from '../components/CheckboxField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { useBackup } from './BackupContext';
import { startFresh } from './startFresh';

const WORD = 'DELETE';

/** Empties the CRM in this browser, so testing can start from the beginning. Only for the MD. */
export function StartFreshCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card title="Delete all data">
      <p>
        Start again with an empty CRM, for example before testing. This empties only this browser, so do it on
        every computer and phone you test with.
      </p>
      <div className="backup-actions">
        <Button className="button-secondary" onClick={() => setOpen(true)}>
          Delete all data
        </Button>
      </div>
      {open && <StartFreshDialog onClose={() => setOpen(false)} />}
    </Card>
  );
}

function StartFreshDialog({ onClose }: { onClose: () => void }) {
  const { settings, downloadCopy, turnOff } = useBackup();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const [copyFirst, setCopyFirst] = useState(true);
  const [settingsToo, setSettingsToo] = useState(false);
  const [typed, setTyped] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const inFolder = settings.mode === 'folder';
  const confirmed = typed.trim().toUpperCase() === WORD;

  useEffect(() => dialog.current?.showModal(), []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!confirmed) return;
    if (copyFirst) downloadCopy();
    // Otherwise today's file in the folder would soon be replaced by an empty one
    if (inFolder) turnOff();
    startFresh(settingsToo);
    notify('All data is deleted. The CRM is empty now.');
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="start-fresh-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="start-fresh-title">Delete all data?</h2>
        <p>
          This deletes every lead, bill, payment, attendance day, leave request, payslip, rating,
          purchase, expense and stock record in this browser. It cannot be undone. Logins stay.
        </p>
        <CheckboxField
          label="Download an Excel copy first"
          checked={copyFirst}
          onChange={(event) => setCopyFirst(event.target.checked)}
        />
        <CheckboxField
          label="Also reset settings: shifts, week offs, salaries, attendance rules, prices, the product list, targets and first service numbers"
          checked={settingsToo}
          onChange={(event) => setSettingsToo(event.target.checked)}
        />
        {inFolder && (
          <p className="callout">
            The daily backup will be turned off, so it does not replace today’s file with an empty one. Turn it
            on again when you start real work.
          </p>
        )}
        <TextField
          label={`Type ${WORD} to confirm`}
          required
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          error={submitted && !confirmed ? `Type ${WORD}` : undefined}
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Delete everything</Button>
        </div>
      </form>
    </dialog>
  );
}
