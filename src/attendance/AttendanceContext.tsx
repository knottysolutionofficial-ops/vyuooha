import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BRANCHES, type Branch, type IsoDate } from '../types/lead';
import {
  FIRST_RULES,
  OLD_COIMBATORE,
  type AttendanceDay,
  type AttendanceRules,
  type LeaveRequest,
  type Payslip,
  type StaffTerms,
} from './attendance';

const STORAGE_KEY = 'vyuooha-crm-attendance-v1';

interface Saved {
  days: readonly AttendanceDay[];
  terms: readonly StaffTerms[];
  requests: readonly LeaveRequest[];
  payslips: readonly Payslip[];
  rules: AttendanceRules;
}

interface AttendanceValue extends Saved {
  /** Each of these returns an undo function. */
  saveDay: (day: AttendanceDay) => () => void;
  clearDay: (userId: string, date: IsoDate) => () => void;
  saveTerms: (terms: StaffTerms) => () => void;
  /** Adds a request, or replaces the one with the same id. */
  saveRequest: (request: LeaveRequest) => () => void;
  removeRequest: (id: string) => () => void;
  /** A new payslip replaces the one of the same person and month. */
  givePayslips: (slips: readonly Payslip[]) => () => void;
  saveRules: (rules: AttendanceRules) => () => void;
}

const AttendanceContext = createContext<AttendanceValue | null>(null);

function readSaved(): Saved {
  const saved = localStorage.getItem(STORAGE_KEY);
  const data = saved ? (JSON.parse(saved) as Partial<Saved>) : {};
  // An office saved as blank, or with the place built in before, uses the built-in place
  const savedOffice = (branch: Branch) => {
    const point = data.rules?.offices?.[branch];
    const isOld = point?.lat === OLD_COIMBATORE.lat && point.lng === OLD_COIMBATORE.lng;
    return isOld ? null : point;
  };
  const offices = Object.fromEntries(
    BRANCHES.map((branch) => [branch, savedOffice(branch) ?? FIRST_RULES.offices[branch]]),
  ) as AttendanceRules['offices'];
  return {
    days: data.days ?? [],
    terms: data.terms ?? [],
    requests: data.requests ?? [],
    payslips: data.payslips ?? [],
    rules: { ...FIRST_RULES, ...data.rules, offices },
  };
}

/** Stands in for the attendance tables. Kept in this browser and shared by its tabs. The backend must
    check the place and the time itself, because a browser can be told anything. */
export function AttendanceProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(readSaved);

  // Fires only for changes made in other tabs. The key is null when all storage is cleared
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === null) setSaved(readSaved());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo<AttendanceValue>(() => {
    /** Starts from what is saved, so a change just made in another tab is not lost. */
    const change = (patch: (now: Saved) => Partial<Saved>) => {
      const now = readSaved();
      const next = { ...now, ...patch(now) };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSaved(next);
    };
    const putDay = (userId: string, date: IsoDate, day: AttendanceDay | undefined) => {
      const isIt = (item: AttendanceDay) => item.userId === userId && item.date === date;
      const before = readSaved().days.find(isIt);
      const put = (item: AttendanceDay | undefined) =>
        change(({ days }) => ({ days: [...days.filter((other) => !isIt(other)), ...(item ? [item] : [])] }));
      put(day);
      return () => put(before);
    };
    const putRequest = (id: string, request: LeaveRequest | undefined) => {
      const before = readSaved().requests.find((item) => item.id === id);
      const put = (item: LeaveRequest | undefined) =>
        change(({ requests }) => ({
          requests: [...requests.filter((other) => other.id !== id), ...(item ? [item] : [])],
        }));
      put(request);
      return () => put(before);
    };
    return {
      ...saved,
      saveRequest: (request) => putRequest(request.id, request),
      removeRequest: (id) => putRequest(id, undefined),
      givePayslips: (slips) => {
        const isOne = (item: Payslip) =>
          slips.some(({ userId, month }) => userId === item.userId && month === item.month);
        const before = readSaved().payslips.filter(isOne);
        const put = (items: readonly Payslip[]) =>
          change(({ payslips }) => ({ payslips: [...payslips.filter((item) => !isOne(item)), ...items] }));
        put(slips);
        return () => put(before);
      },
      saveDay: (day) => putDay(day.userId, day.date, day),
      clearDay: (userId, date) => putDay(userId, date, undefined),
      saveTerms: (terms) => {
        const before = readSaved().terms.find((item) => item.userId === terms.userId);
        const put = (item: StaffTerms | undefined) =>
          change((now) => ({
            terms: [...now.terms.filter(({ userId }) => userId !== terms.userId), ...(item ? [item] : [])],
          }));
        put(terms);
        return () => put(before);
      },
      saveRules: (rules) => {
        const before = readSaved().rules;
        change(() => ({ rules }));
        return () => change(() => ({ rules: before }));
      },
    };
  }, [saved]);

  return <AttendanceContext.Provider value={value}>{children}</AttendanceContext.Provider>;
}

export function useAttendance(): AttendanceValue {
  const value = useContext(AttendanceContext);
  if (!value) throw new Error('useAttendance must be used inside AttendanceProvider');
  return value;
}
