import type { Lead } from '../types/lead';
import type { PriceChoice } from './prices';

/** The style and size a lead already has, to start the calculator with. */
export const choiceOf = (lead: Lead): PriceChoice => ({
  kind: lead.tattooDetails?.tattooType ?? '',
  size: lead.tattooDetails?.size ?? '',
});

/** Keeps the calculator's style and size in the tattoo details. Other services have nowhere to keep them. */
export function withTattooChoice(lead: Lead, { kind, size }: PriceChoice, artist = lead.artist): Lead {
  if (lead.service !== 'Tattoo' || (!kind && !size)) return lead;
  return {
    ...lead,
    tattooDetails: {
      designDescription: '',
      bodyPlacement: '',
      date: lead.bookingCompletedDate,
      ...lead.tattooDetails,
      artist: lead.tattooDetails?.artist || artist,
      tattooType: kind,
      size,
    },
  };
}
