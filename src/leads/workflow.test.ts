import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import { addSitting, isRemoval } from '../removals/sittings';
import type { Bill, Lead } from '../types/lead';
import { postView, settle } from './workflow';

const [sample] = createMockLeads(new Date(2026, 11, 25));
if (!sample) throw new Error('No fake leads');
const bill = (price: number, ...paid: number[]): Bill => ({
  items: [{ description: 'Tattoo', date: '2026-12-20', price, discount: 0 }],
  offerPercent: 0,
  payments: paid.map((amount) => ({ date: '2026-12-10', amount, method: 'UPI' as const })),
  revision: 1,
});
const statuses = (changes: Partial<Lead>) => {
  const { leadStatus, bookingStatus } = settle({
    ...sample,
    leadStatus: 'Contacted',
    bookingStatus: 'Pending',
    bookingConfirmedDate: null,
    bookingCompletedDate: null,
    postStatus: null,
    clientPostShared: false,
    postUploaded: false,
    bill: null,
    ...changes,
  } as Lead);
  return `${leadStatus} / ${bookingStatus}`;
};

describe('the order of a lead', () => {
  const done = { bookingCompletedDate: '2026-12-20', bill: bill(5000, 2000, 3000) };

  it('books only with an advance', () => {
    expect(statuses({ leadStatus: 'Appointment Booked' })).toBe('Contacted / Pending');
    expect(statuses({ bill: bill(5000) })).toBe('Contacted / Pending');
    expect(statuses({ bill: bill(5000, 2000) })).toBe('Appointment Booked / Advance Received');
  });

  it('completes the booking only when the work is done and fully paid', () => {
    expect(statuses({ bill: bill(5000, 5000) })).toBe('Appointment Booked / Advance Received');
    expect(statuses({ ...done, bill: bill(5000, 2000) })).toBe(
      'Appointment Booked / Advance Received',
    );
    expect(statuses(done)).toBe('Post Pending / Completed');
  });

  it('keeps every post that needs work in To do, and only later dates in Upcoming', () => {
    const today = '2026-12-25';
    const view = (changes: Partial<Lead>) => postView(settle({ ...sample, ...done, postStatus: null, ...changes } as Lead), today);
    const wanted = { postStatus: 'With Face' } as const;
    expect(view({})).toBe('todo');
    expect(view({ ...wanted, igFbPostDate: null })).toBe('todo');
    expect(view({ ...wanted, igFbPostDate: '2026-12-24' })).toBe('todo');
    expect(view({ ...wanted, igFbPostDate: today })).toBe('todo');
    expect(view({ ...wanted, igFbPostDate: '2026-12-26' })).toBe('upcoming');
    expect(view({ postStatus: "Don't Post" })).toBe('done');
  });

  it('completes the lead only after the post, or when no post is wanted', () => {
    const wanted = { ...done, postStatus: 'With Face' } as const;
    expect(statuses({ ...wanted, postUploaded: true })).toBe('Post Pending / Completed');
    expect(statuses({ ...wanted, clientPostShared: true })).toBe('Post Pending / Completed');
    expect(statuses({ ...wanted, postUploaded: true, clientPostShared: true })).toBe(
      'Completed / Completed',
    );
    expect(statuses({ ...done, postStatus: "Don't Post" })).toBe('Completed / Completed');
  });

  it('cancels a paid booking that is marked Lost', () => {
    expect(statuses({ leadStatus: 'Lost', bill: bill(5000, 2000) })).toBe('Lost / Cancelled');
    expect(statuses({ leadStatus: 'Lost' })).toBe('Lost / Pending');
  });

  it('opens a removal again when the next set is not fully paid', () => {
    const lead = createMockLeads(new Date(2026, 11, 25))
      .filter(isRemoval)
      .find((item) => item.bookingStatus === 'Completed');
    if (!lead) throw new Error('No completed removal');
    const sitting = { set: 'Set 05', date: '2026-12-25', artist: '' } as const;
    const pay = (amount: number) =>
      settle(addSitting(lead, sitting, 2000, { date: sitting.date, amount, method: 'Cash' }));
    expect(pay(500)).toMatchObject({
      bookingStatus: 'Advance Received',
      bookingCompletedDate: lead.bookingCompletedDate,
    });
    expect(pay(2000).bookingStatus).toBe('Completed');
  });
});
