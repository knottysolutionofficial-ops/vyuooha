import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable } from '../components/DataTable';
import { useNotify } from '../layout/NoticeContext';
import type { User } from '../types/user';
import { formatDate } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import { costOf, type LeaveRequest } from './attendance';
import { RequestBadge } from './MyLeaveCard';
import { costText, requestDates, requestKind } from './requestText';

/** The manager or MD approves what their staff asked for. Waiting ones come first. */
export function RequestsCard({ staff }: { staff: readonly User[] }) {
  const me = useSignedInUser();
  const book = useAttendance();
  const notify = useNotify();
  const today = useToday();
  const rows = book.requests
    .flatMap((request) => {
      const person = staff.find(({ userId }) => userId === request.userId);
      return person ? [{ request, person }] : [];
    })
    .sort(
      ({ request: a }, { request: b }) =>
        Number(b.status === 'Waiting') - Number(a.status === 'Waiting') || b.from.localeCompare(a.from),
    );

  const decide = (request: LeaveRequest, person: User, status: 'Approved' | 'Not approved') =>
    notify(
      `${requestKind(request)} of ${person.name}, ${requestDates(request)}: ${status.toLowerCase()}.`,
      book.saveRequest({ ...request, status, decidedBy: me.name }),
    );

  return (
    <Card
      title="Leave requests"
      description={`${rows.filter(({ request }) => request.status === 'Waiting').length} waiting`}
    >
      <DataTable
        label="Leave requests"
        rows={rows}
        rowKey={({ request }) => request.id}
        emptyMessage="Nobody has asked for leave."
        columns={[
          { header: 'Name', render: ({ person }) => <strong>{person.name}</strong> },
          { header: 'Dates', render: ({ request }) => requestDates(request) },
          { header: 'What', render: ({ request }) => requestKind(request) },
          {
            header: 'Leave without pay',
            render: ({ request, person }) => costText(costOf(request, today, person, book)),
          },
          { header: 'Reason', render: ({ request }) => request.reason },
          { header: 'Asked on', render: ({ request }) => formatDate(request.askedOn) },
          {
            header: 'Status',
            render: ({ request }) => (
              <>
                <RequestBadge status={request.status} />
                {request.decidedBy && <span className="cell-note">By {request.decidedBy}</span>}
              </>
            ),
          },
          {
            header: 'Action',
            render: ({ request, person }) => (
              <div className="row-actions">
                {request.status !== 'Approved' && (
                  <Button
                    className="button-small"
                    aria-label={`Approve ${person.name}, ${requestDates(request)}`}
                    onClick={() => decide(request, person, 'Approved')}
                  >
                    Approve
                  </Button>
                )}
                {request.status !== 'Not approved' && (
                  <Button
                    className="button-secondary button-small"
                    aria-label={`Do not approve ${person.name}, ${requestDates(request)}`}
                    onClick={() => decide(request, person, 'Not approved')}
                  >
                    Do not approve
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />
    </Card>
  );
}
