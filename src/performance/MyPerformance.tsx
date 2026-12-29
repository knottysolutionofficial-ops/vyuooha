import type { ReactNode } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Card } from '../components/Card';
import type { Branch } from '../types/lead';
import { MonthPicker } from './MonthPicker';
import type { MonthOption } from './performance';
import { useRatings } from './RatingsContext';
import { Stars } from './Stars';

interface MyPerformanceProps {
  months: readonly MonthOption[];
  month: MonthOption;
  onMonth: (key: string) => void;
  branches: readonly Branch[];
  figuresIn: (branch: Branch) => readonly { label: string; value: ReactNode }[];
}

/** A person's own stars and numbers for a month, for each branch they work in. Nobody sees another
    person's here. */
export function MyPerformance({
  months,
  month,
  onMonth,
  branches,
  figuresIn,
}: MyPerformanceProps) {
  return (
    <Card title="My performance" description={month.name}>
      <MonthPicker months={months} month={month} onChange={onMonth} />
      {branches.map((branch) => (
        <BranchPerformance
          key={branch}
          branch={branch}
          month={month}
          figures={figuresIn(branch)}
          named={branches.length > 1}
        />
      ))}
    </Card>
  );
}

interface BranchPerformanceProps {
  branch: Branch;
  month: MonthOption;
  figures: readonly { label: string; value: ReactNode }[];
  /** The branch needs a heading when there are two of them. */
  named: boolean;
}

function BranchPerformance({ branch, month, figures, named }: BranchPerformanceProps) {
  const me = useSignedInUser();
  const rating = useRatings().ratingOf(me.userId, branch, month.key);
  return (
    <section className="my-branch" aria-label={branch}>
      {named && <h3>{branch}</h3>}
      <div className="my-performance">
        <div className="my-stars">
          <p>Rating from the manager</p>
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
        </div>
        <dl className="my-figures">
          {figures.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** The manager's stars month by month, latest first, for each branch. */
export function MyRatings({
  months,
  branches,
}: {
  months: readonly MonthOption[];
  branches: readonly Branch[];
}) {
  const me = useSignedInUser();
  const { ratingOf } = useRatings();
  return (
    <Card title="My ratings by month">
      <ul className="rating-months">
        {[...months].reverse().map(({ key, name }) => (
          <li key={key}>
            <span>{name}</span>
            <div className="rating-branches">
              {branches.map((branch) => (
                <div key={branch}>
                  {branches.length > 1 && <span className="cell-note">{branch}</span>}
                  <Stars value={ratingOf(me.userId, branch, key)?.stars ?? null} />
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
