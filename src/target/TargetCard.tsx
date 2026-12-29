import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { parseAmount } from '../leads/leadForm';
import { receivedBetween } from '../billing/bill';
import { BRANCHES, type Lead } from '../types/lead';
import { filterByBranch } from '../utils/leads';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { DEFAULT_TARGET, targetProgress, type TargetSettings } from './target';

const STORAGE_KEY = 'vyuooha-crm-target-v2';
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December',
] as const;

function loadSettings(): TargetSettings {
  const saved = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
  return saved ? (JSON.parse(saved) as TargetSettings) : DEFAULT_TARGET;
}

/** The sales target for both branches together, and how far payments have got towards it. */
export function TargetCard({ leads }: { leads: readonly Lead[] }) {
  const [settings, setSettings] = useState(loadSettings);
  const [editing, setEditing] = useState(false);
  const notify = useNotify();
  const today = toIsoDate(new Date());
  const progress = targetProgress(leads, settings, today);
  const month = MONTHS[Number(today.slice(5, 7)) - 1] ?? '';

  if (editing) {
    return (
      <TargetForm
        settings={settings}
        onCancel={() => setEditing(false)}
        onSave={(next) => {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          setSettings(next);
          setEditing(false);
          notify('Sales target saved.');
        }}
      />
    );
  }

  // Says why this month's amount is not simply a twelfth of the year
  const carried = formatRupees(Math.abs(progress.carried));
  const note =
    progress.carried > 0
      ? `Includes ${carried} missed in earlier months`
      : progress.carried < 0
        ? `Less ${carried} already achieved ahead`
        : undefined;

  const byBranch = (from: string) =>
    BRANCHES.map(
      (branch) =>
        `${branch} ${formatRupees(receivedBetween(filterByBranch(leads, branch), from, today))}`,
    ).join(', ');

  return (
    <Card title="Sales target" description="Both branches, from payments received">
      <div className="targets">
        <Goal
          title={`This month (${month})`}
          done={progress.monthDone}
          target={progress.monthTarget}
          note={note}
          byBranch={byBranch(`${today.slice(0, 8)}01`)}
        />
        <Goal
          title={`This year (from ${formatDate(progress.yearStart)})`}
          done={progress.yearDone}
          target={settings.annual}
          byBranch={byBranch(progress.yearStart)}
        />
      </div>
      <Button className="button-secondary button-small" onClick={() => setEditing(true)}>
        Change target
      </Button>
    </Card>
  );
}

interface GoalProps {
  title: string;
  done: number;
  target: number;
  note?: string | undefined;
  byBranch: string;
}

/** What to achieve, what is achieved and the balance, side by side. */
function Goal({ title, done, target, note, byBranch }: GoalProps) {
  const percent = target === 0 ? 100 : Math.floor((done / target) * 100);
  const reached = done >= target;
  return (
    <section className="goal" aria-label={title}>
      <div className="goal-top">
        <h3>{title}</h3>
        <span className={reached ? 'badge badge-good' : 'badge badge-warm'}>
          {reached ? 'Target reached' : `${percent}% achieved`}
        </span>
      </div>
      <progress aria-label={title} value={Math.min(done, target)} max={target || 1} />
      <dl className="goal-figures">
        <div>
          <dt>To achieve</dt>
          <dd>{formatRupees(target)}</dd>
        </div>
        <div className="goal-good">
          <dt>Achieved</dt>
          <dd>{formatRupees(done)}</dd>
        </div>
        <div className={reached ? 'goal-good' : 'goal-bad'}>
          <dt>{reached ? 'Extra achieved' : 'Balance'}</dt>
          <dd>{formatRupees(Math.abs(target - done))}</dd>
        </div>
      </dl>
      <p>Achieved by branch: {byBranch}</p>
      {note && <p className="muted">{note}</p>}
    </section>
  );
}

interface TargetFormProps {
  settings: TargetSettings;
  onSave: (settings: TargetSettings) => void;
  onCancel: () => void;
}

function TargetForm({ settings, onSave, onCancel }: TargetFormProps) {
  const [annual, setAnnual] = useState(String(settings.annual));
  const [startName, setStartName] = useState<string>(MONTHS[settings.startMonth - 1] ?? 'December');
  const [submitted, setSubmitted] = useState(false);
  const amount = parseAmount(annual);
  const annualOk = amount !== null && amount > 0;
  const startMonth = MONTHS.findIndex((name) => name === startName) + 1;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!annualOk) return;
    onSave({ annual: amount, startMonth });
  };

  return (
    <Card title="Change sales target">
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <div className="form-grid">
          <TextField
            label="Annual target (₹)"
            inputMode="decimal"
            required
            value={annual}
            onChange={(event) => setAnnual(event.target.value)}
            error={submitted && !annualOk ? 'Enter an amount in rupees, such as 4600000' : undefined}
          />
          <SelectField
            label="Year starts in"
            options={MONTHS}
            value={startName}
            onChange={(event) => setStartName(event.target.value)}
          />
        </div>
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">Save target</Button>
        </div>
      </form>
    </Card>
  );
}
