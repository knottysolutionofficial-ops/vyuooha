import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { parseAmount } from '../leads/leadForm';
import type { Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { DEFAULT_TARGET, targetProgress, targetYear, type TargetSettings } from './target';

const STORAGE_KEY = 'vyuooha-crm-target';
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December',
] as const;

function loadSettings(): TargetSettings {
  const saved = sessionStorage.getItem(STORAGE_KEY);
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
        year={(startMonth) => targetYear(startMonth, today)}
        onCancel={() => setEditing(false)}
        onSave={(next) => {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          setSettings(next);
          setEditing(false);
          notify('Sales target saved.');
        }}
      />
    );
  }

  const carried = Math.abs(progress.carried);
  const monthParts: GoalPart[] = [
    { label: 'Monthly share', amount: progress.monthShare },
    ...(progress.carried > 0
      ? [{ label: 'Missed in earlier months', amount: carried, sign: '+', tone: 'bad' } as const]
      : progress.carried < 0
        ? [{ label: 'Achieved ahead', amount: carried, sign: '−', tone: 'good' } as const]
        : []),
  ];

  return (
    <Card title="Sales target" description="Both branches, from payments received">
      <div className="targets">
        <Goal
          title={`${month} target`}
          done={progress.monthDone}
          target={progress.monthTarget}
          partsTitle={`How the ${month} target is made up`}
          parts={monthParts}
        />
        <Goal
          title="Annual target"
          done={progress.yearDone}
          target={settings.annual}
          partsTitle={`Achieved since ${formatDate(progress.yearStart)}`}
          parts={[
            { label: 'Earlier months', amount: progress.yearDone - progress.monthDone },
            { label: month, amount: progress.monthDone, sign: '+', tone: 'good' },
          ]}
        />
      </div>
      <Button className="button-secondary button-small" onClick={() => setEditing(true)}>
        Change target
      </Button>
    </Card>
  );
}

interface GoalPart {
  label: string;
  amount: number;
  sign?: '+' | '−';
  tone?: 'good' | 'bad';
}

interface GoalProps {
  title: string;
  done: number;
  target: number;
  /** Says which amount the parts explain */
  partsTitle: string;
  parts: readonly GoalPart[];
}

/** Target, achieved and what is left side by side, then how one of those amounts is made up. */
function Goal({ title, done, target, partsTitle, parts }: GoalProps) {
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
          <dt>Target</dt>
          <dd>{formatRupees(target)}</dd>
        </div>
        <div className="goal-good">
          <dt>Achieved</dt>
          <dd>{formatRupees(done)}</dd>
        </div>
        <div className={reached ? 'goal-good' : 'goal-bad'}>
          <dt>{reached ? 'Above target' : 'Still to go'}</dt>
          <dd>{formatRupees(Math.abs(target - done))}</dd>
        </div>
      </dl>
      <h4>{partsTitle}</h4>
      <dl className="goal-parts">
        {parts.map(({ label, amount, sign, tone }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={tone && `goal-text-${tone}`}>
              {sign && `${sign} `}
              {formatRupees(amount)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface TargetFormProps {
  settings: TargetSettings;
  year: (startMonth: number) => number;
  onSave: (settings: TargetSettings) => void;
  onCancel: () => void;
}

function TargetForm({ settings, year, onSave, onCancel }: TargetFormProps) {
  const [annual, setAnnual] = useState(String(settings.annual));
  const [startName, setStartName] = useState<string>(MONTHS[settings.startMonth - 1] ?? 'April');
  const [earlier, setEarlier] = useState(() =>
    settings.earlier.year === year(settings.startMonth) ? String(settings.earlier.amount) : '',
  );
  const [submitted, setSubmitted] = useState(false);
  const amount = parseAmount(annual);
  const annualOk = amount !== null && amount > 0;
  const earlierAmount = earlier ? parseAmount(earlier) : 0;
  const startMonth = MONTHS.findIndex((name) => name === startName) + 1;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!annualOk || earlierAmount === null) return;
    onSave({
      annual: amount,
      startMonth,
      earlier: { year: year(startMonth), amount: earlierAmount },
    });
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
          <TextField
            label="Sales already made this year (₹)"
            hint="Before this month, and not in the CRM"
            inputMode="decimal"
            value={earlier}
            onChange={(event) => setEarlier(event.target.value)}
            error={
              submitted && earlierAmount === null
                ? 'Enter an amount in rupees, such as 2500000'
                : undefined
            }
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
