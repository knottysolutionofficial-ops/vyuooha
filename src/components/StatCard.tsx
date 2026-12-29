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
}

export function StatCard({ label, value, format = String, hint, to, alert = false }: StatCardProps) {
  const shown = useCountUp(value);
  return (
    <div className={alert ? 'stat stat-alert' : 'stat'}>
      <dt>{label}</dt>
      <dd className="stat-value">{format(shown)}</dd>
      <dd className="stat-hint">
        <Link to={to} aria-label={`${label}: ${hint}`}>
          {hint}
        </Link>
      </dd>
    </div>
  );
}
