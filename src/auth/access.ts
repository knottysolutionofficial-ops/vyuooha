import type { Role } from '../types/user';

/** The parts of the CRM a login can open.
    - work: dashboard, leads, follow-ups, bookings, billing, removal sets and clients
    - posts: the Posts page
    - manage: reports, the backup, the sales target and the paper tattoo numbers
    - users: adding users and giving roles
    - artist: only the artist's own booked customers */
export type Area = 'work' | 'posts' | 'manage' | 'users' | 'artist';

const AREAS: Record<Role, readonly Area[]> = {
  MD: ['work', 'posts', 'manage', 'users'],
  Manager: ['work', 'posts', 'manage'],
  'Lead Admin': ['work'],
  'Lead & Post Admin': ['work', 'posts'],
  Artist: ['artist'],
};

export const ROLE_HINTS: Record<Role, string> = {
  MD: 'Sees everything and manages users',
  Manager: 'Sees everything except the Users page',
  'Lead Admin': 'Calls, entries, bookings and bills. No posts or reports',
  'Lead & Post Admin': 'Calls, entries, bookings and bills, and all social media posts',
  Artist: 'Sees only customers booked with them, and fills in the tattoo details',
};

export const can = (user: { role: Role }, area: Area) => AREAS[user.role].includes(area);

/** Admins take the calls, so leads are given to them. */
export const takesLeads = (role: Role) => role === 'Lead Admin' || role === 'Lead & Post Admin';

export const homeOf = (user: { role: Role }) =>
  can(user, 'work') ? '/dashboard' : '/my-bookings';
