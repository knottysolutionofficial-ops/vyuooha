import type { StoredPassword } from '../auth/password';
import type { BranchFilter } from './lead';

/** What each role can open is in auth/access.ts. */
export const ROLES = ['MD', 'Manager', 'Lead Admin', 'Lead & Post Admin', 'Artist'] as const;
export type Role = (typeof ROLES)[number];

export interface User {
  userId: string;
  /** Admins and artists are chosen by name in the lead form, so no two users share one. */
  name: string;
  /** Lower case, used to log in */
  username: string;
  role: Role;
  /** 'All' for the MD and managers. Admins and artists can also be kept to one branch. */
  branch: BranchFilter;
  /** Users are switched off rather than deleted, because old leads still name them. */
  active: boolean;
  /** Null for the first demo users until the MD sets one. Any password then logs them in. */
  password: StoredPassword | null;
}
