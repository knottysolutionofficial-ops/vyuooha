import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Service } from '../types/lead';
import type { Expense } from './expenses';
import type { Product, ServiceList, StockBook, StockEntry } from './stock';

const STORAGE_KEY = 'vyuooha-crm-stock-v1';

interface SavedBook extends StockBook {
  expenses: readonly Expense[];
}

interface StockValue extends SavedBook {
  /** Each of these returns an undo function, and throws when the browser has no space left. */
  saveProducts: (products: readonly Product[], lists?: StockBook['lists']) => () => void;
  deleteProduct: (id: string) => () => void;
  /** Adds an entry, or replaces the one with the same id. */
  saveEntry: (entry: StockEntry) => () => void;
  deleteEntry: (id: string) => () => void;
  saveList: (service: Service, list: ServiceList) => () => void;
  /** Adds an expense, or replaces the one with the same id. */
  saveExpense: (expense: Expense) => () => void;
  deleteExpense: (id: string) => () => void;
}

const StockContext = createContext<StockValue | null>(null);

function readBook(): SavedBook {
  const saved = localStorage.getItem(STORAGE_KEY);
  return { products: [], entries: [], lists: {}, expenses: [], ...(saved ? (JSON.parse(saved) as Partial<SavedBook>) : {}) };
}

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** In place, so a list does not jump after an edit. New ones go to the end. */
function put<Item extends { id: string }>(items: readonly Item[], item: Item): Item[] {
  return items.some(({ id }) => id === item.id)
    ? items.map((other) => (other.id === item.id ? item : other))
    : [...items, item];
}

/** Stands in for the stock and expense tables. Kept in this browser and shared by its tabs. */
export function StockProvider({ children }: { children: ReactNode }) {
  const [book, setBook] = useState(readBook);

  // Fires only for changes made in other tabs. The key is null when all storage is cleared
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === null) setBook(readBook());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo<StockValue>(() => {
    /** Starts from what is saved, so a change just made in another tab is not lost. */
    const change = (patch: (now: SavedBook) => Partial<SavedBook>) => {
      const now = readBook();
      const next = { ...now, ...patch(now) };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setBook(next);
    };
    const without = <Item extends { id: string }>(items: readonly Item[], id: string) =>
      items.filter((item) => item.id !== id);
    const setEntry = (id: string, entry: StockEntry | undefined) => {
      const before = readBook().entries.find((item) => item.id === id);
      const set = (item: StockEntry | undefined) =>
        change(({ entries }) => ({ entries: item ? put(entries, item) : without(entries, id) }));
      set(entry);
      return () => set(before);
    };
    const setExpense = (id: string, expense: Expense | undefined) => {
      const before = readBook().expenses.find((item) => item.id === id);
      const set = (item: Expense | undefined) =>
        change(({ expenses }) => ({ expenses: item ? put(expenses, item) : without(expenses, id) }));
      set(expense);
      return () => set(before);
    };
    return {
      ...book,
      saveProducts: (products, lists) => {
        const before = readBook();
        change((now) => ({
          products: products.reduce<readonly Product[]>(put, now.products),
          lists: { ...now.lists, ...lists },
        }));
        return () =>
          change((now) => ({
            products: products.reduce<readonly Product[]>((all, { id }) => {
              const old = before.products.find((item) => item.id === id);
              return old ? put(all, old) : without(all, id);
            }, now.products),
            ...(lists ? { lists: before.lists } : {}),
          }));
      },
      deleteProduct: (id) => {
        const before = readBook();
        const isOther = ({ productId }: { productId: string }) => productId !== id;
        change(({ products, lists }) => ({
          products: without(products, id),
          lists: Object.fromEntries(
            Object.entries(lists).map(([service, { work, kit }]) => [
              service,
              { work: work.filter(isOther), kit: kit.filter(isOther) },
            ]),
          ),
        }));
        return () => change(() => ({ products: before.products, lists: before.lists }));
      },
      saveEntry: (entry) => setEntry(entry.id, entry),
      deleteEntry: (id) => setEntry(id, undefined),
      saveExpense: (expense) => setExpense(expense.id, expense),
      deleteExpense: (id) => setExpense(id, undefined),
      saveList: (service, list) => {
        const before = readBook().lists[service];
        const set = (item: ServiceList | undefined) =>
          change(({ lists: { [service]: _old, ...others } }) => ({
            lists: item ? { ...others, [service]: item } : others,
          }));
        set(list);
        return () => set(before);
      },
    };
  }, [book]);

  return <StockContext.Provider value={value}>{children}</StockContext.Provider>;
}

export function useStock(): StockValue {
  const value = useContext(StockContext);
  if (!value) throw new Error('useStock must be used inside StockProvider');
  return value;
}
