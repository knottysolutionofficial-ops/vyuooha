import type { Branch } from '../types/lead';

/** The first executives. Later ones are added on the Users page. */
export const EXECUTIVES: Record<Branch, readonly string[]> = {
  Coimbatore: ['Executive Coimbatore', 'Executive Coimbatore SPL'],
  Ramanathapuram: ['Executive Ramnad'],
};
/** As named in the December work report. */
export const ARTISTS_IN: Record<Branch, readonly string[]> = {
  Coimbatore: ['Artist Vetri', 'Artist Pranav', 'Dinesh Sir'],
  Ramanathapuram: ['Artist Munish'],
};
export const ARTISTS: readonly string[] = Object.values(ARTISTS_IN).flat();
