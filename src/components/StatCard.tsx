import { Link } from 'react-router-dom';
import { useCountUp } from '../motion/useCountUp';

interface StatCardProps {
  label: string;
  value: number;
  format?: (value: number) => string;
  hint: string;
  /** The page behind this number. The whole card is clickable. */
  to: string;
  /** Marks a number that needs action. */
  alert?: boolean;
  /** Against the same days last month, in percent. Null when there is nothing to compare with. */
  change?: number | null;
}

/** "46% more" in green or "12% less" in red. */
function Change({ percent }: { percent: number }) {
  const rounded = Math.round(percent);
  if (rounded === 0) return <dd className="stat-change">Same as last month</dd>;
  return (
    <dd className={`stat-change ${rounded > 0 ? 'stat-up' : 'stat-down'}`}>
      <span aria-hidden="true">{rounded > 0 ? '▲' : '▼'}</span> {Math.abs(rounded)}%{' '}
      {rounded > 0 ? 'more' : 'less'} than last month
    </dd>
  );
}

export function StatCard({
  label,
  value,
  format = String,
  hint,
  to,
  alert = false,
  change = null,
}: StatCardProps) {
  const shown = useCountUp(value);
  return (
    <div className={alert ? 'stat stat-alert' : 'stat'}>
      <dt>{label}</dt>
      <dd className="stat-value">{format(shown)}</dd>
      {change !== null && <Change percent={change} />}
      <dd className="stat-hint">
        <Link to={to} aria-label={`${label}: ${hint}`}>
          {hint}
        </Link>
      </dd>
    </div>
  );
}
