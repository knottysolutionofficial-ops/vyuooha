import type { LeaveRequest, Payslip } from '../attendance/attendance';
import { monthName } from '../attendance/payslipPdf';
import { requestDates, requestKind } from '../attendance/requestText';
import type { User } from '../types/user';
import { formatDate } from '../utils/dates';

export interface Notice {
  /** The same news never has another key, so a device shows it once */
  key: string;
  /** Without reasons or amounts, because a phone shows it on the locked screen */
  title: string;
  to: string;
  /** News goes away once it was read. The others stay until someone did the work */
  news: boolean;
}

/** What the manager or MD has to answer, and what happened to the person's own leave and salary. */
export function noticesFor(
  me: User,
  staff: readonly User[],
  requests: readonly LeaveRequest[],
  payslips: readonly Payslip[],
  seen: readonly string[],
): Notice[] {
  const asked = requests.flatMap((request): Notice[] => {
    const person = staff.find(({ userId }) => userId === request.userId);
    return person && request.status === 'Waiting'
      ? [
          {
            key: `ask-${request.id}`,
            title: `${person.name} asks: ${requestKind(request)}, ${requestDates(request)}`,
            to: '/attendance?view=leave',
            news: false,
          },
        ]
      : [];
  });
  const answered = requests
    .filter(({ userId, status }) => userId === me.userId && status !== 'Waiting')
    .map((request): Notice => ({
      key: `answer-${request.id}-${request.status}`,
      title:
        request.kind === 'Change week off' && request.status === 'Approved'
          ? `Your week off is now ${formatDate(request.from)}, not ${request.insteadOf ? formatDate(request.insteadOf) : 'the usual day'}`
          : `${request.kind} ${request.status.toLowerCase()}: ${requestDates(request)}`,
      to: '/my-attendance',
      news: true,
    }));
  const slips = payslips
    .filter(({ userId }) => userId === me.userId)
    .map((slip): Notice => ({
      // The amount is in the key only to tell a corrected payslip from the first one
      key: `payslip-${slip.month}-${slip.givenOn}-${slip.pay.payable}`,
      title: `Your payslip for ${monthName(slip.month)} is ready`,
      to: '/my-attendance',
      news: true,
    }));
  return [...asked, ...[...answered, ...slips].filter(({ key }) => !seen.includes(key))];
}
