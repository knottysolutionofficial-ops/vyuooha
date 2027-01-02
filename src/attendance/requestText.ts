import { formatDate } from '../utils/dates';
import type { costOf, LeaveRequest } from './attendance';

/** Sunday, 10 Jan 2027 */
export const dayLabel = (date: string) =>
  `${new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long' })}, ${formatDate(date)}`;

export const requestDates = ({ from, to }: Pick<LeaveRequest, 'from' | 'to'>) =>
  from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}`;

export function requestKind({ kind, part, insteadOf }: LeaveRequest): string {
  if (kind === 'Half day') return `Half day, away in the ${part === 'Second half' ? 'second' : 'first'} half`;
  if (kind === 'Change week off') return `Week off instead of ${insteadOf ? formatDate(insteadOf) : 'the usual one'}`;
  return kind;
}

/** What approving it takes off the salary days. */
export function costText({ days, sandwich }: ReturnType<typeof costOf>): string {
  const own = days === 0.5 ? 'Half a day' : days === 1 ? '1 day' : days > 0 ? `${days} days` : '';
  if (sandwich.length === 0) return own || 'No leave';
  const extra = `${sandwich.length === 1 ? 'the week off' : 'the week offs'} on ${sandwich.map(formatDate).join(', ')} (sandwich leave)`;
  return own ? `${own} and ${extra}` : extra;
}
