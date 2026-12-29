import { receivedBetween } from '../billing/bill';
import type { Branch, IsoDate, Lead } from '../types/lead';

export interface TargetSettings {
  /** Rupees for the whole year */
  annual: number;
  /** The month the target year starts in: 12 for December, 4 for April */
  startMonth: number;
}

/** Each branch has its own target. A branch is missing until someone sets one. */
export type BranchTargets = Partial<Record<Branch, TargetSettings>>;

/** The studio starts counting fresh in December 2026, so nothing from before is carried in. */
export const FIRST_START_MONTH = 12;

/** The calendar year in which the current target year started. */
export function targetYear(startMonth: number, today: IsoDate): number {
  const [year = 0, month = 0] = today.split('-').map(Number);
  return month >= startMonth ? year : year - 1;
}

export interface TargetProgress {
  yearStart: IsoDate;
  yearDone: number;
  yearLeft: number;
  /** One twelfth of the year, before anything is carried over */
  monthShare: number;
  /** Missed in earlier months and added to this one. Negative when they went over. */
  carried: number;
  monthTarget: number;
  monthDone: number;
  monthLeft: number;
}

/** Each month gets a twelfth of the year plus whatever earlier months missed, so the last month's
    target is exactly what is left of the year. */
export function targetProgress(
  leads: readonly Lead[],
  { annual, startMonth }: TargetSettings,
  today: IsoDate,
): TargetProgress {
  const year = targetYear(startMonth, today);
  const month = Number(today.slice(5, 7));
  const monthsBefore = (month - startMonth + 12) % 12;
  const yearStart = `${year}-${String(startMonth).padStart(2, '0')}-01`;
  const monthStart = `${today.slice(0, 8)}01`;

  const monthDone = receivedBetween(leads, monthStart, today);
  const yearDone = receivedBetween(leads, yearStart, today);
  const doneBefore = yearDone - monthDone;
  const monthTarget = Math.max(0, Math.round((annual * (monthsBefore + 1)) / 12 - doneBefore));
  return {
    yearStart,
    yearDone,
    yearLeft: Math.max(0, annual - yearDone),
    monthShare: Math.round(annual / 12),
    carried: Math.round((annual * monthsBefore) / 12 - doneBefore),
    monthTarget,
    monthDone,
    monthLeft: Math.max(0, monthTarget - monthDone),
  };
}
