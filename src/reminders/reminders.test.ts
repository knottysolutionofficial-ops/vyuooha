import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import type { Lead } from '../types/lead';
import { reminderFor, remindersFor } from './reminders';

const TODAY = '2026-12-26';
const [sample] = createMockLeads(new Date(2026, 11, 26));
if (!sample) throw new Error('No fake leads');
const lead = (changes: Partial<Lead>) =>
  ({
    ...sample,
    leadStatus: 'Contacted',
    bookingStatus: 'Pending',
    followUpDate: null,
    appointmentDate: null,
    bookingCompletedDate: null,
    postStatus: null,
    igFbPostDate: null,
    ...changes,
  }) as Lead;
const kind = (changes: Partial<Lead>) => reminderFor(lead(changes), TODAY);
const booked = { bookingStatus: 'Advance Received', leadStatus: 'Appointment Booked' } as const;
const done = {
  bookingStatus: 'Completed',
  leadStatus: 'Post Pending',
  bookingCompletedDate: '2026-12-20',
} as const;

describe('reminders', () => {
  it('finds the one thing to do next', () => {
    expect(kind({ followUpDate: '2026-12-25' })).toBe('call-missed');
    expect(kind({ followUpDate: TODAY })).toBe('call-today');
    expect(kind({ followUpDate: '2026-12-27' })).toBeNull();
    // Without a date nobody is forgotten: the call is for today
    expect(kind({})).toBe('call-today');
    expect(kind({ directVisit: true })).toBeNull();
    expect(kind({ leadStatus: 'Lost' })).toBeNull();
    expect(kind({ ...done })).toBe('post-waiting');
    expect(kind({ ...done, postStatus: 'With Face', igFbPostDate: '2026-12-25' })).toBe('post-late');
    expect(kind({ ...booked, bookingCompletedDate: '2026-12-20' })).toBe('balance');
  });

  it('counts a booked customer once, as an appointment and not also as a call', () => {
    const on = (day: string) => kind({ ...booked, appointmentDate: day, followUpDate: day });
    expect(on('2026-12-24')).toBe('appointment-missed');
    expect(on(TODAY)).toBe('appointment-today');
    expect(on('2026-12-30')).toBeNull();
    expect(kind(booked)).toBe('no-appointment-date');
  });

  it('puts missed work first, the longest waiting at the top, and hides posts from who cannot open them', () => {
    const leads = [
      lead({ leadId: 'today', followUpDate: TODAY }),
      lead({ leadId: 'late', followUpDate: '2026-12-25' }),
      lead({ leadId: 'later', followUpDate: '2026-12-20' }),
      lead({ leadId: 'post', ...done }),
    ];
    const shown = (posts: boolean) =>
      remindersFor(leads, TODAY, posts).map((group) => group.leads.map(({ leadId }) => leadId));
    expect(shown(true)).toEqual([['later', 'late'], ['today'], ['post']]);
    expect(shown(false)).toEqual([['later', 'late'], ['today']]);
  });
});
