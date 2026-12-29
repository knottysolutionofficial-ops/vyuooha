import { SERVICES, type Lead, type Service } from '../types/lead';

export function serviceText(lead: Lead): string {
  return lead.set ? `${lead.service}, ${lead.set}` : lead.service;
}

/** The service a bill line is for. "Removal, Set 02" is a Removal, and a name typed by hand is none. */
export const serviceNamed = (description: string): Service | undefined =>
  SERVICES.find((service) => description === service || description.startsWith(`${service}, `));
