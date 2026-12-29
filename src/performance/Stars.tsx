import { Icon } from '../components/Icon';

/** A rating to read, not to change. */
export function Stars({ value, size = 18 }: { value: number | null; size?: number }) {
  if (value === null) return <span className="muted">Not rated</span>;
  return (
    <span className="stars" role="img" aria-label={`${value} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} className={star <= Math.round(value) ? 'star-on' : undefined}>
          <Icon name="star" size={size} />
        </span>
      ))}
    </span>
  );
}
