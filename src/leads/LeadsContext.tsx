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

function loadStore(): Store {
  const savedLeads = sessionStorage.getItem(STORAGE_KEY);
  const savedNumbers = sessionStorage.getItem(OLD_NUMBERS_KEY);
  const leads = savedLeads ? (JSON.parse(savedLeads) as Lead[]) : createMockLeads(new Date());
  const oldNumbers: OldNumbers = savedNumbers
    ? (JSON.parse(savedNumbers) as OldNumbers)
    : { Coimbatore: null, Ramanathapuram: null };
  return { leads: assignActualIds(leads, oldNumbers), oldNumbers };
}

const replace = (leads: readonly Lead[], lead: Lead) =>
  leads.map((item) => (item.leadId === lead.leadId ? lead : item));

/** Stands in for the database: starts with the fake leads and keeps changes for this browser tab. */
export function LeadsProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState(loadStore);
  const { leads, oldNumbers } = store;

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    sessionStorage.setItem(OLD_NUMBERS_KEY, JSON.stringify(oldNumbers));
  }, [leads, oldNumbers]);

  const value = useMemo<LeadsValue>(() => {
    const replaceLead = (lead: Lead) => {
      const before = leads.find((item) => item.leadId === lead.leadId) ?? lead;
      const put = (item: Lead) =>
        setStore((current) => ({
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
        const leadId = existing?.leadId ?? nextLeadId(leads);
        const lead = formToLead(values, leadId, existing, toIsoDate(new Date()));
        const next = assignActualIds(
          existing ? replace(leads, lead) : [...leads, lead],
          oldNumbers,
        );
        setStore({ leads: next, oldNumbers });
        return next.find((item) => item.leadId === leadId) ?? lead;
      },
      updateLead: (lead, patch) => replaceLead({ ...lead, ...patch }),
      oldNumbers,
      setOldNumber: (branch, number) => {
        const before = oldNumbers[branch];
        const next = { ...oldNumbers, [branch]: number };
        const moved =
          before === null
            ? assignActualIds(leads, next)
            : shiftActualIds(leads, branch, number - before);
        setStore({ leads: moved, oldNumbers: next });
        return () => setStore(store);
      },
      renameStaff: (from, to) =>
        setStore((current) => ({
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
  }, [store, leads, oldNumbers]);

  return <LeadsContext.Provider value={value}>{children}</LeadsContext.Provider>;
}

export function useLeads(): LeadsValue {
  const value = useContext(LeadsContext);
  if (!value) throw new Error('useLeads must be used inside LeadsProvider');
  return value;
}
