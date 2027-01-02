import { useAttendance } from '../attendance/AttendanceContext';
import { useStaff } from '../attendance/useStaff';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { toBuy } from '../stock/stock';
import { useStock } from '../stock/StockContext';
import { BRANCHES, type BranchFilter } from '../types/lead';
import { buyNotice, noticesFor, type Notice } from './notices';
import { useRead } from './remembered';

/** Stock that is low in the branch on the screen, for those who buy, and news about leave and payslips. */
export function useNotices(branch: BranchFilter): Notice[] {
  const me = useSignedInUser();
  const staff = useStaff('All');
  const { requests, payslips } = useAttendance();
  const book = useStock();
  const low = can(me, 'work')
    ? BRANCHES.filter((item) => branch === 'All' || item === branch).flatMap((item) => buyNotice(item, toBuy(book, item)))
    : [];
  return [...noticesFor(me, can(me, 'manage') ? staff : [], requests, payslips, useRead(me.userId)), ...low];
}
