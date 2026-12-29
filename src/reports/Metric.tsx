import { percent } from './outcomes';
import { changePercent } from './report';

interface MetricProps {
  label: string;
  /** Null when there is nothing to work it out from. */
  now: number | null;
  before: number | null;
  beforeLabel: string;
  format?: (value: number) => string;
  /** For figures where less is better, such as lost leads. */
  lowerIsBetter?: boolean;
}

/** One figure, with the same figure for the earlier period under it. */
export function Metric({ label, now, before, beforeLabel, format = String, lowerIsBetter }: MetricProps) {
  const change = now === null || before === null ? null : changePercent(now, before);
  const better = lowerIsBetter ? (now ?? 0) < (before ?? 0) : (now ?? 0) > (before ?? 0);
  const tone = now === before ? 'muted' : better ? 'better' : 'worse';
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd className="stat-value">{now === null ? '–' : format(now)}</dd>
      <dd className="stat-hint">
        {beforeLabel} {before === null ? '–' : format(before)}
        {change !== null && change !== 0 && (
          <span className={tone}>
            {' '}
            {change > 0 ? '▲' : '▼'} {percent(Math.abs(change))}
          </span>
        )}
      </dd>
    </div>
  );
}
