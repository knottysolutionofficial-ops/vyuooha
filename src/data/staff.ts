import type { Branch } from '../types/lead';

/** Who takes the calls in each branch, as named in the studio's sheet. Later staff are added on the Users page. */
export const EXECUTIVE_IN: Record<Branch, string> = {
  Coimbatore: 'Executive Coimbatore',
  Ramanathapuram: 'Executive Ramnad',
};
/** The second executive in Coimbatore. New leads there start with the first, unless this one enters them. */
export const SPL_EXECUTIVE = 'Executive Coimbatore SPL';
/** What earlier versions called the two executives. Browsers may still have them saved. */
export const OLD_EXECUTIVES: readonly string[] = ['Admin 1', 'Admin 2'];
/** The first artists, as named in the December work report. */
export const ARTISTS_IN: Record<Branch, readonly string[]> = {
  Coimbatore: ['Artist Vetri', 'Artist Pranav', 'Dinesh Sir'],
  Ramanathapuram: ['Artist Munish'],
};
