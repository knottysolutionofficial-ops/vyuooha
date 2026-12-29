import { bookingStage, byFollowUpPriority, followUpView, postView } from '../leads/workflow';
import type { IsoDate, Lead } from '../types/lead';

export type ReminderKind =
  | 'appointment-missed'
  | 'call-missed'
  | 'post-late'
  | 'appointment-today'
  | 'call-today'
  | 'balance'
  | 'post-waiting'
  | 'no-appointment-date'
  | 'no-follow-up-date';

/** missed: its day has passed. today: do it today. open: nothing is late, but it can be forgotten. */
export type ReminderLevel = 'missed' | 'today' | 'open';

interface KindInfo {
  title: string;
  level: ReminderLevel;
  /** The page that lists all of them */
  to: string;
  posts?: boolean;
}

/** In the order they are shown, most urgent first. */
export const REMINDER_KINDS: Record<ReminderKind, KindInfo> = {
  'appointment-missed': { title: 'Missed appointments', level: 'missed', to: '/appointments' },
  'call-missed': { title: 'Missed calls', level: 'missed', to: '/follow-ups?view=overdue' },
  'post-late': { title: 'Late posts', level: 'missed', to: '/posts', posts: true },
  'appointment-today': { title: 'Appointments today', level: 'today', to: '/appointments' },
  'call-today': { title: 'Calls today', level: 'today', to: '/follow-ups?view=today' },
  balance: { title: 'Balance to collect', level: 'open', to: '/billing' },
  'post-waiting': { title: 'Posts to do', level: 'open', to: '/posts', posts: true },
  'no-appointment-date': { title: 'Appointment day not fixed', level: 'open', to: '/appointments' },
  'no-follow-up-date': { title: 'No follow-up date', level: 'open', to: '/follow-ups?view=no-date' },
};

/** The one thing to do next for a lead, or null when nothing is waiting. A booked customer whose day
    has come is an appointment, not also a call. */
export function reminderFor(lead: Lead, today: IsoDate): ReminderKind | null {
  const post = postView(lead, today);
  if (post === 'todo') {
    return lead.igFbPostDate && lead.igFbPostDate < today ? 'post-late' : 'post-waiting';
  }
  const stage = bookingStage(lead, today);
  if (stage === 'balance') return 'balance';
  if (stage === 'due') return lead.appointmentDate === today ? 'appointment-today' : 'appointment-missed';

  const call = followUpView(lead, today);
  if (call === 'overdue') return 'call-missed';
  if (call === 'today') return 'call-today';
  if (stage === 'upcoming' && !lead.appointmentDate) return 'no-appointment-date';
  return call === 'no-date' && !stage ? 'no-follow-up-date' : null;
}

/** The day a reminder is about: when it was due, or when the work was done. */
export function reminderDate(kind: ReminderKind, lead: Lead): IsoDate | null {
  switch (kind) {
    case 'appointment-missed':
    case 'appointment-today':
      return lead.appointmentDate;
    case 'call-missed':
    case 'call-today':
      return lead.followUpDate;
    case 'post-late':
      return lead.igFbPostDate;
    case 'balance':
    case 'post-waiting':
      return lead.bookingCompletedDate;
    case 'no-appointment-date':
      return lead.bookingConfirmedDate;
    case 'no-follow-up-date':
      return lead.date;
  }
}

export interface ReminderGroup extends KindInfo {
  kind: ReminderKind;
  /** Longest waiting first */
  leads: Lead[];
}

/** Everything waiting, most urgent first. Groups with nothing in them are left out. */
export function remindersFor(
  leads: readonly Lead[],
  today: IsoDate,
  withPosts: boolean,
): ReminderGroup[] {
  const byKind = new Map<ReminderKind, Lead[]>();
  for (const lead of leads) {
    const kind = reminderFor(lead, today);
    if (kind) byKind.set(kind, [...(byKind.get(kind) ?? []), lead]);
  }
  return (Object.keys(REMINDER_KINDS) as ReminderKind[]).flatMap((kind) => {
    const found = byKind.get(kind);
    const info = REMINDER_KINDS[kind];
    if (!found || (info.posts && !withPosts)) return [];
    const order = (a: Lead, b: Lead) =>
      (reminderDate(kind, a) ?? '').localeCompare(reminderDate(kind, b) ?? '') ||
      byFollowUpPriority(a, b);
    return [{ kind, ...info, leads: found.sort(order) }];
  });
}

export const countLevel = (groups: readonly ReminderGroup[], level: ReminderLevel) =>
  groups.reduce((sum, group) => sum + (group.level === level ? group.leads.length : 0), 0);
