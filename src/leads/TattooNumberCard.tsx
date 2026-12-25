import { useState, type FormEvent } from 'react';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import type { Branch } from '../types/lead';
import { formatTattooNumber, lastActualId } from '../utils/leads';
import { useLeads } from './LeadsContext';

/** Connects one branch's tattoo numbers to the count it kept on paper. Only the MD and managers change it. */
export function TattooNumberCard({ branch }: { branch: Branch }) {
  const { leads, oldNumbers, setOldNumber } = useLeads();
  const mayChange = can(useSignedInUser(), 'manage');
  const notify = useNotify();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();

  const old = oldNumbers[branch];
  const title = `${branch} tattoo numbers`;
  const status =
    old === null
      ? 'Waiting'
      : `Next: ${formatTattooNumber(branch, lastActualId(leads, branch, old) + 1)}`;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const digits = text.replace(/[\s,]/g, '');
    if (!/^\d{1,7}$/.test(digits)) {
      setError('Enter the last number as digits, such as 1250');
      return;
    }
    const undo = setOldNumber(branch, Number(digits));
    notify(`${branch} tattoo numbers now continue from ${Number(digits)}.`, undo);
    setError(undefined);
    setEditing(false);
  };

  if (!mayChange || (old !== null && !editing)) {
    return (
      <Card title={title} description={status}>
        <div className="tattoo-number">
          <p>
            {old === null
              ? 'The MD or manager still has to enter the last number from the paper record.'
              : `The paper record ended at ${old}. The CRM continues from there.`}
          </p>
          {mayChange && (
            <Button
              className="button-secondary button-small"
              aria-label={`Correct the ${branch} number`}
              onClick={() => {
                setText(String(old));
                setEditing(true);
              }}
            >
              Correct
            </Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card title={title} description={status}>
      <form className="tattoo-number" onSubmit={handleSubmit} noValidate autoComplete="off">
        <TextField
          label={`Last ${branch} number on paper`}
          inputMode="numeric"
          value={text}
          onChange={(event) => setText(event.target.value)}
          error={error}
          hint={
            editing
              ? "All of this branch's CRM numbers move by the same amount"
              : 'Completed tattoos get their numbers once you save this'
          }
        />
        <div className="tattoo-number-actions">
          {editing && (
            <Button className="button-secondary" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          )}
          <Button type="submit" aria-label={`Save the ${branch} number`}>
            Save
          </Button>
        </div>
      </form>
    </Card>
  );
}
