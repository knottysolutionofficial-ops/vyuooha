import { useState } from 'react';
import { takesLeads } from '../auth/access';
import { useUsers } from '../auth/UsersContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { useLeads } from '../leads/LeadsContext';
import type { Branch, IsoDate } from '../types/lead';
import type { User } from '../types/user';
import { filterByBranch } from '../utils/leads';
import { formatRupees } from '../utils/money';
import { MonthPicker } from './MonthPicker';
import { adminWork, artistWork, lateCalls, recentMonths } from './performance';
import { RateDialog } from './RateDialog';
import { useRatings } from './RatingsContext';
import { Stars } from './Stars';

/** A number with a bar behind it, so the best and the weakest are seen at once. */
function Bar({ value, best, text }: { value: number; best: number; text?: string }) {
  return (
    <div className="value-bar">
      <span>{text ?? value}</span>
      <span className="value-track" aria-hidden="true">
        <span style={{ width: `${best === 0 ? 0 : (value / best) * 100}%` }} />
      </span>
    </div>
  );
}

const best = (values: readonly number[]) => Math.max(0, ...values);

/** How every admin and artist of one branch is doing in a month, with the stars the manager or MD
    gives. */
export function StaffPerformance({ branch, today }: { branch: Branch; today: IsoDate }) {
  const { users } = useUsers();
  const { leads: allLeads } = useLeads();
  const leads = filterByBranch(allLeads, branch);
  const { ratingOf } = useRatings();
  const months = recentMonths(today);
  const [chosen, setChosen] = useState('');
  const [rating, setRating] = useState<User | null>(null);
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  const staff = users.filter(
    (user) =>
      user.active && user.branch === branch,
  );
  const admins = staff
    .filter((user) => takesLeads(user.role))
    .map((user) => ({
      user,
      ...adminWork(leads, user.name, month.period),
      late: lateCalls(leads, user.name, today),
    }))
    .sort((a, b) => b.value - a.value);
  const artists = staff
    .filter((user) => user.role === 'Artist')
    .map((user) => ({ user, ...artistWork(leads, user.name, month.period) }))
    .sort((a, b) => b.amount - a.amount);

  const name = {
    header: 'Name',
    render: ({ user }: { user: User }) => (
      <div>
        <strong>{user.name}</strong>
        <span className="cell-note">{user.branch}</span>
      </div>
    ),
  };
  const stars = {
    header: 'Work performance',
    render: ({ user }: { user: User }) => {
      const given = ratingOf(user.userId, branch, month.key);
      return (
        <div className="rate-cell">
          <Stars value={given?.stars ?? null} />
          <Button
            className="button-secondary button-small"
            aria-label={`${given ? 'Change rating for' : 'Rate'} ${user.name}, ${branch}`}
            onClick={() => setRating(user)}
          >
            {given ? 'Change' : 'Rate'}
          </Button>
        </div>
      );
    },
  };

  const bestBooked = best(admins.map(({ booked }) => booked));
  const bestValue = best(admins.map(({ value }) => value));
  const adminColumns: readonly Column<(typeof admins)[number]>[] = [
    name,
    { header: 'New leads', render: (row) => row.leads },
    { header: 'Booked', render: (row) => <Bar value={row.booked} best={bestBooked} /> },
    {
      header: 'Booked amount',
      render: (row) => <Bar value={row.value} best={bestValue} text={formatRupees(row.value)} />,
    },
    // Late calls are known only as they stand now, not for an earlier month
    ...(month === months.at(-1)
      ? [
          {
            header: 'Late calls now',
            render: (row: (typeof admins)[number]) =>
              row.late > 0 ? <span className="late">{row.late}</span> : 0,
          },
        ]
      : []),
    stars,
  ];

  const bestWorks = best(artists.map(({ works }) => works));
  const bestAmount = best(artists.map(({ amount }) => amount));
  const artistColumns: readonly Column<(typeof artists)[number]>[] = [
    name,
    { header: 'Work finished', render: (row) => <Bar value={row.works} best={bestWorks} /> },
    {
      header: 'Work amount',
      render: (row) => <Bar value={row.amount} best={bestAmount} text={formatRupees(row.amount)} />,
    },
    { header: 'Removal sets', render: (row) => row.sets },
    {
      header: 'Customer rating',
      render: (row) => (row.rating === null ? 'Not rated' : `${row.rating} of 5`),
    },
    stars,
  ];

  return (
    <Card title={`Staff performance, ${branch}`} description="Rate each person once a month">
      <MonthPicker months={months} month={month} onChange={setChosen} />
      <h3 className="staff-heading">Executives</h3>
      <DataTable
        label={`Admin performance, ${branch}`}
        columns={adminColumns}
        rows={admins}
        rowKey={({ user }) => user.userId}
        emptyMessage="No executives yet."
      />
      <h3 className="staff-heading">Artists</h3>
      <DataTable
        label={`Artist performance, ${branch}`}
        columns={artistColumns}
        rows={artists}
        rowKey={({ user }) => user.userId}
        emptyMessage="No artists yet."
      />
      {rating && (
        <RateDialog
          person={rating}
          branch={branch}
          month={month}
          onClose={() => setRating(null)}
        />
      )}
    </Card>
  );
}
