import type { StoredPassword } from '../auth/password';
import type { BranchFilter } from './lead';

/** Admins see both branches and manage users. Executives work in one branch. */
export const ROLES = ['Admin', 'Executive'] as const;
export type Role = (typeof ROLES)[number];

export interface User {
  userId: string;
  /** An executive's name is also the choice in the lead form, so no two users share one. */
  name: string;
  /** Lower case, used to log in */
  username: string;
  role: Role;
  /** 'All' for admins, one branch for executives */
  branch: BranchFilter;
  /** Users are switched off rather than deleted, because old leads still name them. */
  active: boolean;
  /** Null for the first demo users until an admin sets one. Any password then logs them in. */
  password: StoredPassword | null;
}
