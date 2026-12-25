import type { Branch } from '../types/lead';

/** The first admins, who take the calls. Later staff are added on the Users page. */
export const ADMINS = ['Admin 1', 'Admin 2'] as const;
/** The first artists, as named in the December work report. */
export const ARTISTS_IN: Record<Branch, readonly string[]> = {
  Coimbatore: ['Artist Vetri', 'Artist Pranav', 'Dinesh Sir'],
  Ramanathapuram: ['Artist Munish'],
};
