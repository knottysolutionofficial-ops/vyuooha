import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { useLeads } from '../leads/LeadsContext';
import type { BranchFilter } from '../types/lead';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';
import { countLevel, remindersFor } from './reminders';

/** What is waiting in a branch for the signed-in user. */
export function useReminders(branch: BranchFilter) {
  const { leads } = useLeads();
  const me = useSignedInUser();
  const today = useToday();
  const groups = remindersFor(filterByBranch(leads, branch), today, can(me, 'posts'));
  return {
    today,
    groups,
    missed: countLevel(groups, 'missed'),
    dueToday: countLevel(groups, 'today'),
    open: countLevel(groups, 'open'),
  };
}
