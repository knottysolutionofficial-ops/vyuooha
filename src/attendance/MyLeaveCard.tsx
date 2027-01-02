import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable } from '../components/DataTable';
import { useNotify } from '../layout/NoticeContext';
import { formatDate } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import { weekOffsOf, type LeaveRequest } from './attendance';
import { LeaveDialog } from './LeaveDialog';
import { requestDates, requestKind } from './requestText';

const TONES: Record<LeaveRequest['status'], string> = {
  Waiting: 'badge-warm',
  Approved: 'badge-good',
  'Not approved': 'badge-bad',
};
export const RequestBadge = ({ status }: Pick<LeaveRequest, 'status'>) => (
  <span className={`badge ${TONES[status]}`}>{status}</span>
);

/** A person's own requests, and the button for a new one. */
export function MyLeaveCard() {
  const me = useSignedInUser();
  const book = useAttendance();
  const { requests, removeRequest } = book;
  const today = useToday();
  const offs = weekOffsOf(today.slice(0, 7), me.userId, book);
  const notify = useNotify();
  const [asking, setAsking] = useState(false);
  const mine = requests
    .filter(({ userId }) => userId === me.userId)
    .sort((a, b) => b.from.localeCompare(a.from));

  return (
    <Card title="My leave" description="Leave and half days need approval">
      <p className="muted">
        {offs.length > 0 ? `Week offs this month: ${offs.map(formatDate).join(', ')}. ` : ''}
        Only the manager or MD sets and changes week offs.
      </p>
      <DataTable
        label="My leave requests"
        rows={mine}
        rowKey={({ id }) => id}
        emptyMessage="You have not asked for leave yet."
        columns={[
          { header: 'Dates', render: (item) => <strong>{requestDates(item)}</strong> },
          { header: 'What', render: requestKind },
          { header: 'Reason', render: ({ reason }) => reason || '–' },
          {
            header: 'Status',
            render: ({ status, decidedBy }) => (
              <>
                <RequestBadge status={status} />
                {decidedBy && <span className="cell-note">By {decidedBy}</span>}
              </>
            ),
          },
          {
            header: 'Action',
            render: (item) =>
              item.status === 'Waiting' ? (
                <Button
                  className="button-secondary button-small"
                  aria-label={`Withdraw the request for ${formatDate(item.from)}`}
                  onClick={() => notify('Request withdrawn.', removeRequest(item.id))}
                >
                  Withdraw
                </Button>
              ) : (
                '–'
              ),
          },
        ]}
      />
      <Button className="card-button" onClick={() => setAsking(true)}>
        Ask for leave
      </Button>
      {asking && <LeaveDialog onClose={() => setAsking(false)} />}
    </Card>
  );
}
