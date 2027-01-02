import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import type { User } from '../types/user';
import type { StaffRating } from './RatingsContext';
import { Stars } from './Stars';

export interface Figure {
  label: string;
  value: ReactNode;
  /** The same number in the month before */
  before?: ReactNode;
  /** The page with the leads behind the number */
  link?: { to: string; text: string };
}

interface PersonPerformanceProps {
  person: User;
  monthName: string;
  rating: StaffRating | undefined;
  rateLabel: string;
  onRate: () => void;
  /** What the earlier number is called: this month compares only up to the same day */
  beforeText: string;
  figures: readonly Figure[];
}

/** One person's month for the manager and MD: the stars with the note, and each number beside the
    month before. */
export function PersonPerformance({
  person,
  monthName,
  rating,
  rateLabel,
  onRate,
  beforeText,
  figures,
}: PersonPerformanceProps) {
  return (
    <section aria-label={`${person.name}, ${monthName}`}>
      <h3 className="staff-heading">
        {person.name}, {monthName}
      </h3>
      <div className="my-performance">
        <div className="my-stars">
          <p>Work performance</p>
          {rating ? (
            <>
              <Stars value={rating.stars} size={30} />
              <strong>{rating.stars} of 5</strong>
              {rating.note && <p className="my-note">{rating.note}</p>}
              <p className="muted">Rated by {rating.ratedBy}</p>
            </>
          ) : (
            <p className="muted">Not rated for this month yet</p>
          )}
          <div className="card-button">
            <Button
              className={rating ? 'button-secondary button-small' : 'button-small'}
              aria-label={rateLabel}
              onClick={onRate}
            >
              {rating ? 'Change' : 'Rate'}
            </Button>
          </div>
        </div>
        <dl className="my-figures">
          {figures.map(({ label, value, before, link }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
              {before !== undefined && <dd className="figure-note">{beforeText}: {before}</dd>}
              {link && (
                <dd className="figure-note">
                  <Link to={link.to}>{link.text}</Link>
                </dd>
              )}
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
