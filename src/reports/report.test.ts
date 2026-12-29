import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import type { Lead } from '../types/lead';
import { toCsv } from './csv';
import {
  actualAmount,
  changePercent,
  chartSteps,
  conversionsIn,
  deliveryByExecutive,
  enquiriesIn,
  lastMonth,
  outcomesOf,
  previousPeriod,
  rankOf,
  speedOf,
  workDeliveries,
  worksIn,
} from './report';

const [sample] = createMockLeads(new Date(2026, 11, 25));
if (!sample) throw new Error('No fake leads');
let nextId = 1;
const lead = (changes: Partial<Lead>) =>
  ({ ...sample, leadId: `T-${nextId++}`, ...changes }) as Lead;
const done = (executive: string, date: string, bookingCompletedDate: string, actualBudget = 1000) =>
  lead({
    executive,
    date,
    bookingConfirmedDate: bookingCompletedDate,
    bookingCompletedDate,
    actualBudget,
    leadStatus: 'Completed',
    bookingStatus: 'Completed',
  });
const open = (executive: string, date: string) =>
  lead({
    executive,
    date,
    bookingConfirmedDate: null,
    bookingCompletedDate: null,
    actualBudget: null,
    leadStatus: 'Contacted',
    bookingStatus: 'Pending',
  });

describe('periods', () => {
  it('compares with the same dates a month earlier', () => {
    expect(previousPeriod({ from: '2026-12-01', to: '2026-12-18' })).toEqual({
      from: '2026-11-01',
      to: '2026-11-18',
    });
    expect(previousPeriod({ from: '2027-01-05', to: '2027-01-05' })).toEqual({
      from: '2026-12-05',
      to: '2026-12-05',
    });
  });

  it('compares whole months with whole months, whatever their length', () => {
    expect(previousPeriod({ from: '2026-11-01', to: '2026-11-30' })).toEqual({
      from: '2026-10-01',
      to: '2026-10-31',
    });
    expect(previousPeriod({ from: '2027-03-01', to: '2027-03-30' }).to).toBe('2027-02-28');
    expect(lastMonth('2027-01-15')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('never overlaps a period longer than a month', () => {
    expect(previousPeriod({ from: '2026-10-01', to: '2026-12-25' })).toEqual({
      from: '2026-07-01',
      to: '2026-09-25',
    });
  });
});

describe('figures', () => {
  const december = { from: '2026-12-01', to: '2026-12-31' };

  it('counts enquiries by enquiry date and works by completed date', () => {
    const leads = [done('A', '2026-11-28', '2026-12-02', 1500), done('A', '2026-12-30', '2027-01-02')];
    expect(enquiriesIn(leads, december)).toEqual([leads[1]]);
    expect(worksIn(leads, december)).toEqual([leads[0]]);
    expect(actualAmount(worksIn(leads, december))).toBe(1500);
  });

  it('splits every lead into completed, pending or cancelled', () => {
    const { total, completed, pending, cancelled } = outcomesOf(createMockLeads(new Date()));
    expect(completed + pending + cancelled).toBe(total);
  });

  it('gives no percentage when there was nothing before', () => {
    expect(changePercent(30, 31)).toBeCloseTo(-3.23, 2);
    expect(changePercent(7, 1)).toBe(600);
    expect(changePercent(5, 0)).toBeNull();
    expect(changePercent(0, 0)).toBe(0);
  });
});

describe('the studio sheet', () => {
  it('gives each lead a due date, and says if its work was on time', () => {
    const leads = [
      done('A', '2026-12-01', '2026-12-04'), // on the due date
      done('A', '2026-12-02', '2026-12-10'), // due on the 5th
      open('A', '2026-12-03'), // due on the 6th
      open('A', '2026-12-24'), // not due yet
      { ...open('A', '2026-12-05'), leadStatus: 'Lost' } as Lead,
    ];
    const rows = workDeliveries(leads, { from: '2026-12-01', to: '2026-12-31' }, 3, '2026-12-25');
    expect(rows.map(({ due, status, delay }) => [due, status, delay])).toEqual([
      ['2026-12-04', 'On time', 0],
      ['2026-12-05', 'Delayed', 5],
      ['2026-12-06', 'Pending', 19],
      ['2026-12-27', 'Pending', 0],
    ]);
  });

  it('draws a column a day, or a month when the period is long, and misses no day', () => {
    const month = chartSteps({ from: '2026-11-01', to: '2026-11-30' });
    expect(month).toHaveLength(30);
    expect(month.at(-1)?.period).toEqual({ from: '2026-11-30', to: '2026-11-30' });
    expect(chartSteps({ from: '2026-11-10', to: '2027-01-05' }).map(({ period }) => period)).toEqual([
      { from: '2026-11-10', to: '2026-11-30' },
      { from: '2026-12-01', to: '2026-12-31' },
      { from: '2027-01-01', to: '2027-01-05' },
    ]);
    expect(chartSteps({ from: '2026-12-02', to: '2026-12-01' })).toEqual([]);
  });

  it('lets equal figures share a rank', () => {
    expect([3, 1, 3].map((value, _, all) => rankOf(value, all))).toEqual([1, 3, 1]);
  });
});

describe('delivery', () => {
  it('stops counting at the confirmed date, and values unfinished work at its budget', () => {
    const finishedLater = {
      ...done('A', '2026-12-01', '2026-12-20', 5000),
      bookingConfirmedDate: '2026-12-04',
    };
    const confirmed = lead({
      executive: 'A',
      date: '2026-12-01',
      budget: 700,
      actualBudget: null,
      leadStatus: 'Appointment Booked',
      bookingStatus: 'Advance Received',
      bookingConfirmedDate: '2026-12-06',
      bookingCompletedDate: null,
    });
    const all = [finishedLater, confirmed, open('A', '2026-12-24')];
    const converted = conversionsIn(all, { from: '2026-12-01', to: '2026-12-10' });
    expect(converted).toEqual([finishedLater, confirmed]);
    const [row] = deliveryByExecutive(['A'], converted, all, 7, '2026-12-25');
    // The confirmed lead has waited 24 days for its work, but it is already converted
    expect(row).toMatchObject({ converted: 2, average: 4, value: 5700, openLate: 0 });
  });

  it('measures days to convert, on-time share and late open leads for each executive', () => {
    const works = [
      done('Slow', '2026-12-01', '2026-12-11', 500), // 10 days
      done('Fast', '2026-12-01', '2026-12-01', 1000), // same day
      done('Fast', '2026-12-01', '2026-12-08', 2000), // 7 days, exactly the target
      done('Fast', '2026-12-01', '2026-12-09', 3000), // 8 days
    ];
    const all = [...works, open('Slow', '2026-12-10'), open('Slow', '2026-12-18')];
    const rows = deliveryByExecutive(['Slow', 'Fast', 'Nobody'], works, all, 7, '2026-12-25');
    expect(rows.map((row) => row.executive)).toEqual(['Fast', 'Slow', 'Nobody']);
    expect(rows[0]).toMatchObject({ converted: 3, average: 5, fastest: 0, slowest: 8, value: 6000 });
    expect(rows[0]?.onTimePercent).toBeCloseTo(66.67, 1);
    expect(rows[1]).toMatchObject({ converted: 1, average: 10, onTimePercent: 0, openLate: 1 });
    expect(rows[2]).toMatchObject({ converted: 0, average: null, onTimePercent: null });
    expect(works.map(speedOf)).toEqual(['8 to 14 days', 'Same day', '4 to 7 days', '8 to 14 days']);
  });
});

describe('download', () => {
  it('escapes quotes and stops text from running as a formula', () => {
    expect(toCsv([['Name', 1.005], ['=SUM(A1)', null], ['He said "hi"', 5]])).toBe(
      '"Name",1\r\n"\'=SUM(A1)",\r\n"He said ""hi""",5',
    );
  });
});
