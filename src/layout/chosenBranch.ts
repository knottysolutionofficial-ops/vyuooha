import { BRANCHES, type BranchFilter } from '../types/lead';

/** The branch the MD or a manager last looked at, kept for this tab when the page is loaded again. */
const KEY = 'vyuooha-crm-branch';

export function lastBranch(userId: string | undefined): BranchFilter {
  const saved = sessionStorage.getItem(KEY);
  return BRANCHES.find((item) => saved === `${userId} ${item}`) ?? 'All';
}

export function rememberBranch(userId: string, branch: BranchFilter) {
  sessionStorage.setItem(KEY, `${userId} ${branch}`);
}
