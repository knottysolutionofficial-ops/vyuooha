import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createMockLeads } from '../data/mockLeads';
import type { Branch, Lead } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { assignActualIds, nextLeadId, shiftActualIds, type OldNumbers } from '../utils/leads';
import { isRemoval } from '../removals/sittings';
import { formToLead, type LeadFormValues } from './leadForm';
import { settle, type LeadPatch } from './workflow';

/** Change the version whenever the Lead type changes, so old saved data is ignored. */
const STORAGE_KEY = 'vyuooha-crm-leads-v11';
const OLD_NUMBERS_KEY = 'vyuooha-crm-old-tattoo-numbers';

interface LeadsValue {
  leads: readonly Lead[];
  /** Adds a lead, or replaces `existing`. Returns it as saved, with its IDs. */
  saveLead: (values: LeadFormValues, existing?: Lead) => Lead;
  /** Changes a few fields. Returns a function that puts the lead back as it was. */
  updateLead: (lead: Lead, patch: LeadPatch) => () => void;
  /** Replaces a whole lead, for changes that touch service fields. Returns an undo function. */
  replaceLead: (lead: Lead) => () => void;
  /** The last tattoo number each branch reached on paper. */
  oldNumbers: OldNumbers;
  /** Sets or corrects a branch's paper count and its CRM numbers with it. Returns an undo function. */
  setOldNumber: (branch: Branch, value: number) => () => void;
  /** Keeps leads with their admin and artist when that user's name changes. */
  renameStaff: (from: string, to: string) => void;
}

const LeadsContext = createContext<LeadsValue | null>(null);

interface Store {
  leads: Lead[];
  oldNumbers: OldNumbers;
}

/** Earlier versions kept leads in the tab, so a tab that is still open brings its own along. */
const readSaved = (key: string) => localStorage.getItem(key) ?? sessionStorage.getItem(key);

function writeStore({ leads, oldNumbers }: Store) {
  localStorage.setItem(OLD_NUMBERS_KEY, JSON.stringify(oldNumbers));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
}

function loadStore(): Store {
  const savedLeads = readSaved(STORAGE_KEY);
  const savedNumbers = readSaved(OLD_NUMBERS_KEY);
  const leads = savedLeads ? (JSON.parse(savedLeads) as Lead[]) : createMockLeads(new Date());
  const oldNumbers: OldNumbers = savedNumbers
    ? (JSON.parse(savedNumbers) as OldNumbers)
    : { Coimbatore: null, Ramanathapuram: null };
  return { leads: assignActualIds(leads, oldNumbers), oldNumbers };
}

const replace = (leads: readonly Lead[], lead: Lead) =>
  leads.map((item) => (item.leadId === lead.leadId ? lead : item));

/** Stands in for the database: starts with the fake leads and keeps changes in this
    browser. Every tab shares them. */
export function LeadsProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState(loadStore);
  const { leads, oldNumbers } = store;

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY) === null) writeStore(store);
    // Fires only for changes made in other tabs. The key is null when all storage is cleared
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === OLD_NUMBERS_KEY || key === null) setStore(loadStore());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
    // Only once: later changes are written as they are made
  }, []);

  const value = useMemo<LeadsValue>(() => {
    /** Starts from what is saved, so a change just made in another tab is not lost. */
    const change = (update: (current: Store) => Store) => {
      const next = update(loadStore());
      writeStore(next);
      setStore(next);
      return next;
    };
    const replaceLead = (lead: Lead) => {
      const before = leads.find((item) => item.leadId === lead.leadId) ?? lead;
      const put = (item: Lead) =>
        change((current) => ({
          ...current,
          leads: assignActualIds(replace(current.leads, item), current.oldNumbers),
        }));
      put(settle({ ...lead, lastUpdated: toIsoDate(new Date()) }));
      return () => put(before);
    };
    return {
      leads,
      replaceLead,
      saveLead: (values, existing) => {
        const today = toIsoDate(new Date());
        const leadId = existing?.leadId ?? nextLeadId(loadStore().leads);
        const lead = formToLead(values, leadId, existing, today);
        const next = change((current) => ({
          ...current,
          leads: assignActualIds(
            existing ? replace(current.leads, lead) : [...current.leads, lead],
            current.oldNumbers,
          ),
        }));
        return next.leads.find((item) => item.leadId === leadId) ?? lead;
      },
      updateLead: (lead, patch) => replaceLead({ ...lead, ...patch }),
      oldNumbers,
      setOldNumber: (branch, number) => {
        const saved = loadStore();
        const before = saved.oldNumbers[branch];
        const next = { ...saved.oldNumbers, [branch]: number };
        const moved =
          before === null
            ? assignActualIds(saved.leads, next)
            : shiftActualIds(saved.leads, branch, number - before);
        change(() => ({ leads: moved, oldNumbers: next }));
        return () => void change(() => saved);
      },
      renameStaff: (from, to) =>
        void change((current) => ({
          ...current,
          leads: current.leads.map((lead) => {
            const name = (current: string) => (current === from ? to : current);
            const renamed = { ...lead, executive: name(lead.executive), artist: name(lead.artist) };
            if (renamed.tattooDetails) {
              const { artist } = renamed.tattooDetails;
              renamed.tattooDetails = { ...renamed.tattooDetails, artist: name(artist) };
            }
            if (isRemoval(renamed)) {
              return {
                ...renamed,
                sittings: renamed.sittings.map((item) => ({ ...item, artist: name(item.artist) })),
              };
            }
            return renamed;
          }),
        })),
    };
  }, [leads, oldNumbers]);

  return <LeadsContext.Provider value={value}>{children}</LeadsContext.Provider>;
}

export function useLeads(): LeadsValue {
  const value = useContext(LeadsContext);
  if (!value) throw new Error('useLeads must be used inside LeadsProvider');
  return value;
}
