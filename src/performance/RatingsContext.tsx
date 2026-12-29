import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Branch, IsoDate } from '../types/lead';

const STORAGE_KEY = 'vyuooha-crm-ratings-v1';

/** What the manager or MD thinks of one person's work in one branch and month. */
export interface StaffRating {
  userId: string;
  /** Missing on the first ratings, which were for both branches together. */
  branch?: Branch;
  /** 2026-12 */
  month: string;
  /** 1 to 5 */
  stars: number;
  /** Shown to the person who was rated */
  note: string;
  ratedBy: string;
  ratedOn: IsoDate;
}

interface RatingsValue {
  ratings: readonly StaffRating[];
  ratingOf: (userId: string, branch: Branch, month: string) => StaffRating | undefined;
  /** Adds a rating, or replaces the one for that branch and month. Returns an undo function. */
  saveRating: (rating: StaffRating & { branch: Branch }) => () => void;
}

const RatingsContext = createContext<RatingsValue | null>(null);

function readRatings(): readonly StaffRating[] {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? (JSON.parse(saved) as StaffRating[]) : [];
}

/** Stands in for the ratings table. Kept in this browser and shared by its tabs. */
export function RatingsProvider({ children }: { children: ReactNode }) {
  const [ratings, setRatings] = useState(readRatings);

  // Fires only for changes made in other tabs. The key is null when all storage is cleared
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === null) setRatings(readRatings());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo<RatingsValue>(() => {
    const isFor = (item: StaffRating, userId: string, branch: Branch | undefined, month: string) =>
      item.userId === userId && item.branch === branch && item.month === month;
    const find = (
      list: readonly StaffRating[],
      userId: string,
      branch: Branch | undefined,
      month: string,
    ) => list.find((item) => isFor(item, userId, branch, month));
    /** Starts from what is saved, so a rating just given in another tab is not lost. */
    const put = (
      userId: string,
      branch: Branch,
      month: string,
      rating: StaffRating | undefined,
    ) => {
      const others = readRatings().filter((item) => !isFor(item, userId, branch, month));
      const next = rating ? [...others, rating] : others;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setRatings(next);
    };
    return {
      ratings,
      ratingOf: (userId, branch, month) =>
        find(ratings, userId, branch, month) ?? find(ratings, userId, undefined, month),
      saveRating: (rating) => {
        const { userId, branch, month } = rating;
        const before = find(readRatings(), userId, branch, month);
        put(userId, branch, month, rating);
        return () => put(userId, branch, month, before);
      },
    };
  }, [ratings]);

  return <RatingsContext.Provider value={value}>{children}</RatingsContext.Provider>;
}

export function useRatings(): RatingsValue {
  const value = useContext(RatingsContext);
  if (!value) throw new Error('useRatings must be used inside RatingsProvider');
  return value;
}
