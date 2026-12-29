import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useSignedInUser } from '../auth/AuthContext';
import { Card } from '../components/Card';
import type { MonthOption } from './performance';
import { useRatings } from './RatingsContext';

export interface Improvement {
  count: number;
  /** What it is about, after the number */
  text: string;
  /** Why it matters or what to do */
  advice: string;
  link?: { to: string; label: string };
}

/** What a person can do better, most urgent first, with the manager's words for the month. */
export function ImproveCard({ month, items }: { month: MonthOption; items: readonly Improvement[] }) {
  const me = useSignedInUser();
  const { ratingOf } = useRatings();
  const rating = me.branch === 'All' ? null : ratingOf(me.userId, me.branch, month.key);
  const open = items.filter(({ count }) => count > 0);
  const row = (key: string, title: ReactNode, advice: string, link?: Improvement['link']) => (
    <li key={key}>
      <div>
        <strong>{title}</strong>
        <span className="cell-note">{advice}</span>
      </div>
      {link && (
        <Link className="button button-secondary button-small" to={link.to}>
          {link.label}
        </Link>
      )}
    </li>
  );
  return (
    <Card title="What to improve">
      <ul className="improve">
        {rating &&
          row('rating', `${rating.ratedBy} gave you ${rating.stars} of 5`, rating.note || month.name)}
        {open.map(({ count, text, advice, link }) => row(text, `${count} ${text}`, advice, link))}
      </ul>
      {open.length === 0 && <p className="empty">Nothing is waiting. Good work.</p>}
    </Card>
  );
}
