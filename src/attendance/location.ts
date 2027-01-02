import { BRANCHES, type Branch, type BranchFilter } from '../types/lead';
import { EXTRA_PLACES, type AttendanceRules, type Point } from './attendance';

/** A position vaguer than this could be anywhere in the area, so it proves nothing. In metres. */
const VAGUEST = 200;
/** As exact as a phone gets. Waiting longer would not change the answer. In metres. */
const EXACT = 20;
/** The most a vague position may add to the radius, so nobody can log in from far away. In metres. */
const MOST_MARGIN = 100;
/** How long to wait for a better position after the first one. */
const IMPROVE_MS = 12_000;

export type Position = Point & { accuracy: number };
export type LocationProblem = 'unsupported' | 'denied' | 'unavailable';

/** Asks the device where it is, now and not from memory. The first answer of a phone is often far off
    and gets better within seconds, so this waits for one that is enough, or takes the best it got. */
export function currentPosition(
  enough: (here: Position) => boolean = () => false,
): Promise<Position | LocationProblem> {
  if (!('geolocation' in navigator)) return Promise.resolve('unsupported');
  return new Promise((resolve) => {
    let best: Position | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let watch: number | undefined;
    let finished = false;
    const finish = (result: Position | LocationProblem) => {
      finished = true;
      clearTimeout(timer);
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      resolve(result);
    };
    watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (finished) return;
        const here = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
        if (!best || here.accuracy < best.accuracy) best = here;
        if (here.accuracy <= EXACT || enough(here)) finish(here);
        // Starts with the first position, so the time to allow location does not count
        else timer ??= setTimeout(() => best && finish(best), IMPROVE_MS);
      },
      ({ code }) => {
        if (finished) return;
        if (code === 1) finish('denied');
        else if (!best) finish('unavailable');
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
    if (finished) navigator.geolocation.clearWatch(watch);
  });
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
    return { problem: 'The office location is not set yet. Ask the manager to set it in Staff & Artists, Attendance settings.' };
  }
  const extra = known.flatMap(({ branch: item }) => {
    const point = EXTRA_PLACES[item];
    return point ? [{ branch: item, point }] : [];
  });
  const nearestTo = (here: Point, places = known) =>
    places
      .map((item) => ({ branch: item.branch, away: distance(here, item.point) }))
      .reduce((a, b) => (b.away < a.away ? b : a));
  /** The device is somewhere in a circle around its position, so that circle has to reach the radius. */
  const isInside = (here: Position) =>
    here.accuracy <= VAGUEST &&
    nearestTo(here, [...known, ...extra]).away <= radius + Math.min(here.accuracy, MOST_MARGIN);
  const here = await currentPosition(isInside);
  if (typeof here === 'string') return { problem: PROBLEMS[here] };
  if (here.accuracy > VAGUEST) {
    return { problem: 'Your location is not exact enough. Turn on GPS or use your phone, then try again.' };
  }
  if (isInside(here)) return { branch: nearestTo(here, [...known, ...extra]).branch };
  // The message is about the office, not the extra place
  const nearest = nearestTo(here);
  const away =
    nearest.away < 1000
      ? `${Math.round(nearest.away)} metres`
      : `${Number((nearest.away / 1000).toFixed(1))} km`;
  return { problem: `You are ${away} from the ${nearest.branch} office. This works only within ${radius} metres of it.` };
}
