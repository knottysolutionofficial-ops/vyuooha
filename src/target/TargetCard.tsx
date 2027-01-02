import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { parseAmount } from '../leads/leadForm';
import { recentMonths } from '../performance/performance';
import type { Branch, Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { FIRST_START_MONTH, monthsBefore, targetProgress, type BranchTargets, type TargetSettings } from './target';

// v2 held one target for both branches together, which cannot be split without asking
const STORAGE_KEY = 'vyuooha-crm-target-v3';
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December',
] as const;

function loadTargets(): BranchTargets {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? (JSON.parse(saved) as BranchTargets) : {};
}

interface TargetCardProps {
  branch: Branch;
  /** Only this branch's leads */
  leads: readonly Lead[];
}

/** One branch's sales target, and how far its payments have got towards it. */
export function TargetCard({ branch, leads }: TargetCardProps) {
  const [settings, setSettings] = useState(() => loadTargets()[branch]);
  const [editing, setEditing] = useState(false);
  const notify = useNotify();
  if (editing) {
    return (
      <TargetForm
        branch={branch}
        settings={settings}
        onCancel={() => setEditing(false)}
        onSave={(next) => {
          // Read again, so the other branch's target is kept
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadTargets(), [branch]: next }));
          setSettings(next);
          setEditing(false);
          notify(`${branch} sales target saved.`);
        }}
      />
    );
  }

  if (!settings) {
    return (
      <Card title="Sales target" description={branch}>
        <p className="target-empty">No sales target is set for {branch} yet.</p>
        <Button className="button-secondary button-small" onClick={() => setEditing(true)}>
          Set target
        </Button>
      </Card>
    );
  }

  const today = toIsoDate(new Date());
  const progress = targetProgress(leads, settings, today);
  const month = MONTHS[Number(today.slice(5, 7)) - 1] ?? '';

  // Says why this month's amount is not simply a twelfth of the year
  const carried = formatRupees(Math.abs(progress.carried));
  const note =
    progress.carried > 0
      ? `Includes ${carried} missed in earlier months`
      : progress.carried < 0
        ? `Less ${carried} already achieved ahead`
        : undefined;

  return (
    <Card title="Sales target" description={`${branch}, from payments received`}>
      <div className="targets">
        <Goal
          title={`This month (${month})`}
          done={progress.monthDone}
          target={progress.monthTarget}
          note={note}
        />
        <Goal
          title={`This year (from ${formatDate(progress.countStart)})`}
          done={progress.yearDone}
          target={progress.yearTarget}
          note={
            progress.monthsCounted < 12
              ? `For ${progress.monthsCounted} of the 12 months. The whole year is ${formatRupees(settings.annual)}`
              : undefined
          }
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
}

/** What to achieve, what is achieved and the balance, side by side. */
function Goal({ title, done, target, note }: GoalProps) {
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
      {note && <p className="muted">{note}</p>}
    </section>
  );
}

interface TargetFormProps {
  branch: Branch;
  /** Undefined the first time */
  settings: TargetSettings | undefined;
  onSave: (settings: TargetSettings) => void;
  onCancel: () => void;
}

function TargetForm({ branch, settings, onSave, onCancel }: TargetFormProps) {
  const [annual, setAnnual] = useState(settings ? String(settings.annual) : '');
  const [startName, setStartName] = useState<string>(
    MONTHS[(settings?.startMonth ?? FIRST_START_MONTH) - 1] ?? 'December',
  );
  const [countName, setCountName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const amount = parseAmount(annual);
  const annualOk = amount !== null && amount > 0;
  const startMonth = MONTHS.findIndex((name) => name === startName) + 1;
  const today = toIsoDate(new Date());
  /** The target year up to this month, oldest first */
  const months = recentMonths(today, monthsBefore(startMonth, today) + 1);
  const saved = settings && (months.find(({ key }) => key === settings.countFrom) ?? months[0]);
  // A new target starts now: the CRM may not have the payments of earlier months
  const countFrom = months.find(({ name }) => name === countName) ?? saved ?? months.at(-1);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!annualOk) return;
    onSave({ annual: amount, startMonth, ...(countFrom ? { countFrom: countFrom.key } : {}) });
  };

  return (
    <Card title={`${settings ? 'Change' : 'Set'} the ${branch} sales target`}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <div className="form-grid">
          <TextField
            label="Annual target (₹)"
            inputMode="decimal"
            required
            value={annual}
            onChange={(event) => setAnnual(event.target.value)}
            error={submitted && !annualOk ? 'Enter an amount in rupees, such as 2000000' : undefined}
          />
          <SelectField
            label="Year starts in"
            options={MONTHS}
            value={startName}
            onChange={(event) => setStartName(event.target.value)}
          />
          <SelectField
            label="Count from"
            options={months.map(({ name }) => name)}
            value={countFrom?.name ?? ''}
            onChange={(event) => setCountName(event.target.value)}
            hint="The first month with all payments in the CRM. Earlier months are not counted as missed"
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
