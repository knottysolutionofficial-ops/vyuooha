import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { createMockLeads } from '../data/mockLeads';
import { EXECUTIVE_IN, OLD_EXECUTIVES } from '../data/staff';
import { BRANCHES, SERVICES, type Branch, type Lead, type Service } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { assignActualIds, nextLeadId, shiftActualIds, withBranchIds, type OldNumbers } from '../utils/leads';
import { isRemoval } from '../removals/sittings';
import { recordOf, type CallMade } from './callLog';
import { formToLead, type LeadFormValues } from './leadForm';
import { keepFollowUps, settle, type LeadPatch } from './workflow';

/** Change the version whenever the Lead type changes, so old saved data is ignored. */
const STORAGE_KEY = 'vyuooha-crm-leads-v11';
const OLD_NUMBERS_KEY = 'vyuooha-crm-old-tattoo-numbers';

interface LeadsValue {
  leads: readonly Lead[];
  /** Adds a lead, or replaces `existing`. Returns it as saved, with its IDs. A changed service or
      branch gives a new lead ID, unless there is a bill, because the customer may hold it already. */
  saveLead: (values: LeadFormValues, existing?: Lead) => Lead;
  /** Changes a few fields. Returns a function that puts the lead back as it was. `call` is given
      when the change comes from a logged call. */
  updateLead: (lead: Lead, patch: LeadPatch, call?: CallMade) => () => void;
  /** Replaces a whole lead, for changes that touch service fields. Returns an undo function. */
  replaceLead: (lead: Lead) => () => void;
  /** The last number each service reached on paper in each branch. */
  oldNumbers: OldNumbers;
  /** Sets or corrects a branch's paper counts and its CRM numbers with them. Returns an undo function. */
  setOldNumbers: (branch: Branch, numbers: Partial<Record<Service, number>>) => () => void;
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

/** The published site starts empty. Development and tests start with the fake leads. */
const firstLeads = () => (import.meta.env.PROD ? [] : createMockLeads(new Date()));

/** Leads of the old "Admin 1" and "Admin 2" go to the executive of their branch, as in the studio's sheet. */
const withSheetExecutive = (lead: Lead): Lead =>
  OLD_EXECUTIVES.includes(lead.executive) ? { ...lead, executive: EXECUTIVE_IN[lead.branch] } : lead;

function loadStore(): Store {
  const savedLeads = readSaved(STORAGE_KEY);
  const savedNumbers = readSaved(OLD_NUMBERS_KEY);
  const leads = savedLeads ? (JSON.parse(savedLeads) as Lead[]).map(withSheetExecutive) : firstLeads();
  const saved = savedNumbers ? (JSON.parse(savedNumbers) as Partial<Record<Branch, unknown>>) : {};
  // Earlier versions saved one number for each branch, for its tattoos, or null without one
  const numbersOf = (branch: Branch): OldNumbers[Branch] => {
    const value = saved[branch];
    if (typeof value === 'number') return { Tattoo: value };
    return value && typeof value === 'object' ? value : {};
  };
  const oldNumbers: OldNumbers = {
    Coimbatore: numbersOf('Coimbatore'),
    Ramanathapuram: numbersOf('Ramanathapuram'),
  };
  return { leads: assignActualIds(withBranchIds(leads), oldNumbers), oldNumbers };
}

/** Takes the record from what was saved before, whatever the caller sends, and adds this change to it. */
function withRecord(lead: Lead, before: Lead | undefined, by: string, call?: CallMade) {
  const { callLog: _, ...rest } = lead;
  const record = recordOf(lead, before, by, new Date(), call);
  const callLog = [...(before?.callLog ?? []), ...(record ? [record] : [])];
  return { lead: { ...rest, ...(callLog.length > 0 ? { callLog } : {}) } as Lead, record };
}

const replace = (leads: readonly Lead[], lead: Lead) =>
  leads.map((item) => (item.leadId === lead.leadId ? lead : item));

/** Stands in for the database: keeps the leads in this browser. Every tab shares them. */
export function LeadsProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState(loadStore);
  const { leads, oldNumbers } = store;
  const by = useAuth().user?.name ?? '';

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
    const replaceLead = (lead: Lead, call?: CallMade) => {
      const before = leads.find((item) => item.leadId === lead.leadId) ?? lead;
      const put = (item: Lead) =>
        change((current) => ({
          ...current,
          leads: assignActualIds(replace(current.leads, item), current.oldNumbers),
        }));
      const settled = keepFollowUps(settle({ ...lead, lastUpdated: toIsoDate(new Date()) }), before);
      const { lead: saved, record } = withRecord(settled, before, by, call);
      put(saved);
      // Undo brings the lead back, but the record keeps the line and says it was undone
      return () =>
        put(
          record
            ? { ...before, callLog: [...(before.callLog ?? []), { ...record, undone: true as const }] }
            : before,
        );
    };
    return {
      leads,
      replaceLead: (lead) => replaceLead(lead),
      saveLead: (values, existing) => {
        const today = toIsoDate(new Date());
        const service = SERVICES.find((item) => item === values.service) ?? 'Tattoo';
        const branch = BRANCHES.find((item) => item === values.branch) ?? 'Coimbatore';
        const keepsId =
          existing &&
          (existing.bill !== null || (existing.service === service && existing.branch === branch));
        const leadId = keepsId
          ? existing.leadId
          : nextLeadId(loadStore().leads, { branch, service });
        const { lead } = withRecord(
          keepFollowUps(formToLead(values, leadId, existing, today), existing),
          existing,
          by,
        );
        const next = change((current) => ({
          ...current,
          leads: assignActualIds(
            existing
              ? current.leads.map((item) => (item.leadId === existing.leadId ? lead : item))
              : [...current.leads, lead],
            current.oldNumbers,
          ),
        }));
        return next.leads.find((item) => item.leadId === leadId) ?? lead;
      },
      updateLead: (lead, patch, call) => replaceLead({ ...lead, ...patch }, call),
      oldNumbers,
      setOldNumbers: (branch, numbers) => {
        const saved = loadStore();
        const before = saved.oldNumbers[branch];
        const next = { ...saved.oldNumbers, [branch]: { ...before, ...numbers } };
        const moved = SERVICES.reduce<Lead[]>(
          (leads, service) =>
            shiftActualIds(leads, { branch, service }, (numbers[service] ?? before[service] ?? 0) - (before[service] ?? 0)),
          saved.leads,
        );
        change(() => ({ leads: moved, oldNumbers: next }));
        return () => void change(() => saved);
      },
      renameStaff: (from, to) =>
        void change((current) => ({
          ...current,
          leads: current.leads.map((lead) => {
            const name = (current: string) => (current === from ? to : current);
            const renamed = { ...lead, executive: name(lead.executive), artist: name(lead.artist) };
            if (renamed.callLog) {
              renamed.callLog = renamed.callLog.map((item) => ({ ...item, by: name(item.by) }));
            }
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
  }, [leads, oldNumbers, by]);

  return <LeadsContext.Provider value={value}>{children}</LeadsContext.Provider>;
}

export function useLeads(): LeadsValue {
  const value = useContext(LeadsContext);
  if (!value) throw new Error('useLeads must be used inside LeadsProvider');
  return value;
}
