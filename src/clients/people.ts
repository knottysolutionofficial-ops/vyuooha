import { aadhaarDigits, mobileDigits } from '../leads/leadForm';
import { isClient } from '../leads/workflow';
import { isRemoval } from '../removals/sittings';
import type { ClientType, IsoDate, Lead } from '../types/lead';

/** Everything one customer has had with the studio. */
export interface Person {
  /** Only for telling people apart on screen. Never the Aadhaar number. */
  key: string;
  /** Latest enquiry first */
  leads: [Lead, ...Lead[]];
}

/** Puts leads of the same customer together. The same Aadhaar number is the same person. The same
    mobile is too, unless that mobile has been used with two Aadhaar numbers, as in a family. */
export function groupPeople(leads: readonly Lead[]): Person[] {
  const aadhaarsOn = new Map<string, Set<string>>();
  for (const { mobile, aadhaarNumber } of leads) {
    if (!aadhaarNumber) continue;
    aadhaarsOn.set(mobile, (aadhaarsOn.get(mobile) ?? new Set()).add(aadhaarNumber));
  }
  const groups = new Map<string, [Lead, ...Lead[]]>();
  for (const lead of leads) {
    const [only, ...others] = aadhaarsOn.get(lead.mobile) ?? [];
    const id = lead.aadhaarNumber || (only && others.length === 0 ? only : lead.mobile);
    const group = groups.get(id);
    if (group) group.push(lead);
    else groups.set(id, [lead]);
  }
  return [...groups.values()].map((group) => {
    group.sort((a, b) => b.date.localeCompare(a.date) || b.leadId.localeCompare(a.leadId));
    return { key: group[0].leadId, leads: group };
  });
}

/** Customers with at least one lead that is done, fully paid and finished on social media. */
export const clientsIn = (leads: readonly Lead[]): Person[] =>
  groupPeople(leads).filter((person) => person.leads.some(isClient));

export function personOf(leads: readonly Lead[], lead: Lead): Person {
  const found = groupPeople(leads).find((person) =>
    person.leads.some((item) => item.leadId === lead.leadId),
  );
  return found ?? { key: lead.leadId, leads: [lead] };
}

/** Whether they were new when this lead came in. Older leads go by whether an earlier one exists. */
export function clientTypeOf(leads: readonly Lead[], lead: Lead): ClientType {
  if (lead.clientType) return lead.clientType;
  const oldest = personOf(leads, lead).leads.at(-1);
  return oldest && oldest.leadId !== lead.leadId ? 'Existing client' : 'New client';
}

/** The days the customer came in for work, latest first. Two services on one day are one visit. */
export function visitDates(leads: readonly Lead[]): IsoDate[] {
  const days = leads.flatMap((lead) => [
    ...(isRemoval(lead) ? lead.sittings.map((sitting) => sitting.date) : []),
    ...(lead.bookingCompletedDate
      ? [
          lead.bookingCompletedDate,
          // The first line is the lead's own service. Later lines are work added afterwards.
          ...(lead.bill?.items.slice(1).map((item) => item.date) ?? []),
        ]
      : []),
  ]);
  return [...new Set(days)].sort().reverse();
}

/** A typed mobile or Aadhaar number. It is private, so it must not go into the address of a page. */
export const isNumber = (search: string) => /^[+\d\s-]*\d[+\d\s-]*$/.test(search);

/** Finds a lead by name, by any part of the mobile number, or by the whole Aadhaar number. */
export function matchesSearch(lead: Lead, search: string): boolean {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  if (lead.customerName.toLowerCase().includes(text) || lead.leadId.toLowerCase() === text) {
    return true;
  }
  if (!/^[+\d\s-]+$/.test(text)) return false;
  const digits = mobileDigits(text) ?? aadhaarDigits(text);
  return (
    lead.mobile.replace(/\s/g, '').includes(digits) ||
    (digits.length === 12 && lead.aadhaarNumber === digits)
  );
}
