import { canChange } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { useUsers } from '../auth/UsersContext';
import type { BranchFilter } from '../types/lead';
import type { User } from '../types/user';
import { useAttendance } from './AttendanceContext';
import { hasAttendance } from './attendance';

/** The people whose attendance and leave the signed-in manager or MD looks after, also the ones switched
    off. Managers are not among their own staff: the MD looks after them. */
export function useStaff(branch: BranchFilter): User[] {
  const me = useSignedInUser();
  const { users } = useUsers();
  return users.filter(
    (user) =>
      hasAttendance(user.role) &&
      user.userId !== me.userId &&
      canChange(me, user) &&
      (branch === 'All' || user.branch === branch || user.branch === 'All'),
  );
}

/** How many of their leave requests wait for an answer, in both branches, so none is overlooked. */
export function useWaitingRequests(): number {
  const staff = useStaff('All');
  const { requests } = useAttendance();
  return requests.filter(
    ({ status, userId }) => status === 'Waiting' && staff.some((user) => user.userId === userId),
  ).length;
}
