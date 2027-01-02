import type { Role, User } from '../types/user';

/** The parts of the CRM a login can open. Everyone has a dashboard, made for their role.
    - work: leads, follow-ups, bookings, billing, removal sets, clients, and the stock with its purchases and expenses
    - posts: the Posts page
    - manage: the owner's dashboard, staff ratings, attendance and salaries, reports, changing products and stock counts, the backup, the sales target and where the service numbers start
    - users: adding users, with their role and branch
    - artist: only the artist's own booked customers
    - own: a person's report on their own work, and nobody else's
    - attend: marking their own login and logout. Everyone but the MD */
export type Area = 'work' | 'posts' | 'manage' | 'users' | 'artist' | 'own' | 'attend';

const AREAS: Record<Role, readonly Area[]> = {
  MD: ['work', 'posts', 'manage', 'users'],
  Manager: ['work', 'posts', 'manage', 'users', 'attend'],
  'Lead Admin': ['work', 'own', 'attend'],
  'Lead & Post Admin': ['work', 'posts', 'own', 'attend'],
  Artist: ['artist', 'own', 'attend'],
};

export const ROLE_HINTS: Record<Role, string> = {
  MD: 'Sees everything and manages users',
  Manager: 'Sees everything, and manages admins and artists',
  'Lead Admin': 'Calls, entries, bookings, bills and their own performance. No posts or studio reports',
  'Lead & Post Admin': 'Calls, entries, bookings, bills, all social media posts and their own performance',
  Artist: 'Sees only customers booked with them with the tattoo details, and their own performance',
};

export const can = (user: { role: Role }, area: Area) => AREAS[user.role].includes(area);

/** The MD and managers can look at either branch, and choose one after the login. Admins and artists belong to one and see only that. */
export const seesBothBranches = (role: Role) => role === 'MD' || role === 'Manager';

/** False for an admin or artist saved before everyone had one branch, until someone chooses it. */
export const hasBranch = (user: User) => seesBothBranches(user.role) || user.branch !== 'All';

/** Managers look after the admins and artists. Only the MD changes other managers and MDs. */
export const canChange = (me: User, other: User) =>
  me.role === 'MD' || me.userId === other.userId || !seesBothBranches(other.role);

/** Items used for a finished work are entered once. After that only the branch's admin corrects them. */
export const correctsItems = (role: Role) => takesLeads(role);

/** Admins take the calls, so leads are given to them. */
export const takesLeads = (role: Role) => role === 'Lead Admin' || role === 'Lead & Post Admin';
