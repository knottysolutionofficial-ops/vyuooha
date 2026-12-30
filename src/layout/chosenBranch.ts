import { BRANCHES, type Branch } from '../types/lead';

/** The branch the MD or a manager chose on the welcome screen, kept for this tab when the page is loaded again. */
const KEY = 'vyuooha-crm-branch';

/** Null until they have chosen one. */
export function lastBranch(userId: string): Branch | null {
  const saved = sessionStorage.getItem(KEY);
  return BRANCHES.find((item) => saved === `${userId} ${item}`) ?? null;
}

export function rememberBranch(userId: string, branch: Branch) {
  sessionStorage.setItem(KEY, `${userId} ${branch}`);
}
