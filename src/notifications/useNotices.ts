import { useAttendance } from '../attendance/AttendanceContext';
import { useStaff } from '../attendance/useStaff';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { noticesFor, type Notice } from './notices';
import { useRead } from './remembered';

export function useNotices(): Notice[] {
  const me = useSignedInUser();
  const staff = useStaff('All');
  const { requests, payslips } = useAttendance();
  return noticesFor(me, can(me, 'manage') ? staff : [], requests, payslips, useRead(me.userId));
}
