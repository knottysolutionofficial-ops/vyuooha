import type { Lead } from '../types/lead';

export function serviceText(lead: Lead): string {
  return lead.set ? `${lead.service}, ${lead.set}` : lead.service;
}
