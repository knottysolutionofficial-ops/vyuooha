import type { DayResult, DayStatus } from './attendance';

const BADGES: Record<DayStatus, string> = {
  Present: 'badge-good',
  'Half day': 'badge-warm',
  'Week off': 'badge-neutral',
  Leave: 'badge-bad',
  Absent: 'badge-bad',
  'Not logged in yet': 'badge-warm',
};

type Shown = Pick<DayResult, 'status' | 'workedWeekOff' | 'sandwich'>;

export function dayText({ status, workedWeekOff, sandwich }: Shown): string {
  if (sandwich) return 'Sandwich leave';
  if (workedWeekOff) return status === 'Half day' ? 'Worked half of week off' : 'Worked on week off';
  return status;
}

export const DayBadge = ({ day }: { day: Shown }) => (
  <span className={`badge ${BADGES[day.status]}`}>{dayText(day)}</span>
);
