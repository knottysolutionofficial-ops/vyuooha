import { BRANCHES, type Branch, type BranchFilter } from '../types/lead';
import type { AttendanceRules, Point } from './attendance';

/** A position vaguer than this could be anywhere in the area, so it proves nothing. In metres. */
const VAGUEST = 200;

export type Position = Point & { accuracy: number };
export type LocationProblem = 'unsupported' | 'denied' | 'unavailable';

/** Asks the device where it is, now and not from memory. */
export function currentPosition(): Promise<Position | LocationProblem> {
  if (!('geolocation' in navigator)) return Promise.resolve('unsupported');
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      ({ code }) => resolve(code === 1 ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    ),
  );
}

/** Metres between two places. */
export function distance(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const half = (angle: number) => Math.sin((angle * rad) / 2) ** 2;
  const h =
    half(b.lat - a.lat) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * half(b.lng - a.lng);
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "11.0231, 76.9661", as Google Maps copies it. Null when it is not a place. */
export function parsePoint(text: string): Point | null {
  const match = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  if (!match) return null;
  const [lat, lng] = [Number(match[1]), Number(match[2])];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export const PROBLEMS: Record<LocationProblem, string> = {
  unsupported: 'This browser cannot tell where it is. Use Chrome on your phone.',
  denied: 'Location is blocked. Allow location for the CRM in the browser, then try again.',
  unavailable: 'Your location could not be found. Turn on GPS, then try again.',
};

export type OfficeCheck = { branch: Branch } | { problem: string };

/** Whether the device is at an office this person works in. Managers work in both. */
export async function checkOffice(
  { offices, radius }: Pick<AttendanceRules, 'offices' | 'radius'>,
  branch: BranchFilter,
): Promise<OfficeCheck> {
  const allowed = BRANCHES.filter((item) => branch === 'All' || item === branch);
  const known = allowed.flatMap((item) => {
    const point = offices[item];
    return point ? [{ branch: item, point }] : [];
  });
  if (known.length === 0) {
    return { problem: 'The office location is not set yet. Ask the manager to set it in Staff attendance, Settings.' };
  }
  const here = await currentPosition();
  if (typeof here === 'string') return { problem: PROBLEMS[here] };
  if (here.accuracy > VAGUEST) {
    return { problem: 'Your location is not exact enough. Turn on GPS or use your phone, then try again.' };
  }
  const nearest = known
    .map((item) => ({ branch: item.branch, away: distance(here, item.point) }))
    .reduce((a, b) => (b.away < a.away ? b : a));
  if (nearest.away <= radius) return { branch: nearest.branch };
  const away =
    nearest.away < 1000
      ? `${Math.round(nearest.away)} metres`
      : `${Number((nearest.away / 1000).toFixed(1))} km`;
  return { problem: `You are ${away} from the ${nearest.branch} office. This works only at the office.` };
}
