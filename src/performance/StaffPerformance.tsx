import { useState } from 'react';
import { Link } from 'react-router-dom';
import { takesLeads } from '../auth/access';
import { useUsers } from '../auth/UsersContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { SelectField } from '../components/SelectField';
import { useLeads } from '../leads/LeadsContext';
import { previousPeriod } from '../reports/report';
import type { Branch, IsoDate } from '../types/lead';
import type { User } from '../types/user';
import { filterByBranch } from '../utils/leads';
import { formatRupees } from '../utils/money';
import { MonthPicker } from './MonthPicker';
import { adminWork, artistWork, lateCalls, recentMonths } from './performance';
import { PersonPerformance, type Figure } from './PersonPerformance';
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

type Team = 'Executives' | 'Artists';

const EVERYONE = 'Everyone';
const NOT_RATED = 'Not rated yet';
const LATE = 'With late calls';

/** Highest first, but names from A to Z. The first of each is how the list starts. */
const SORTS = {
  Executives: ['Booked amount', 'Booked', 'New leads', 'Late calls now', 'Name'],
  Artists: ['Work amount', 'Work finished', 'Customer rating', 'Name'],
} as const;

const best = (values: readonly number[]) => Math.max(0, ...values);

/** How the staff of one branch are doing in a month, one team at a time, with the stars the manager or
    MD gives. Choosing one person shows their month beside the month before. */
export function StaffPerformance({ branch, today }: { branch: Branch; today: IsoDate }) {
  const { users } = useUsers();
  const { leads: allLeads } = useLeads();
  const leads = filterByBranch(allLeads, branch);
  const { ratingOf } = useRatings();
  const months = recentMonths(today);
  const [chosen, setChosen] = useState('');
  const [team, setTeam] = useState<Team>('Executives');
  const [personName, setPersonName] = useState('');
  const [show, setShow] = useState<string>(EVERYONE);
  const [sort, setSort] = useState('');
  const [rating, setRating] = useState<User | null>(null);
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;
  // Late calls are known only as they stand now, not for an earlier month
  const isNow = month === months.at(-1);

  const staff = users.filter(
    (user) => user.active && user.branch === branch && (takesLeads(user.role) || user.role === 'Artist'),
  );
  const isRated = (user: User) => Boolean(ratingOf(user.userId, branch, month.key));
  const shows = [EVERYONE, NOT_RATED, ...(team === 'Executives' && isNow ? [LATE] : [])];
  const showing = shows.includes(show) ? show : EVERYONE;
  const sorts: readonly string[] = SORTS[team].filter((item) => isNow || item !== 'Late calls now');
  const sorting = sorts.includes(sort) ? sort : sorts[0];
  const byName = (a: { user: User }, b: { user: User }) => a.user.name.localeCompare(b.user.name);

  const allAdmins = staff
    .filter((user) => takesLeads(user.role))
    .map((user) => ({
      user,
      ...adminWork(leads, user.name, month.period),
      late: lateCalls(leads, user.name, today),
    }));
  const allArtists = staff
    .filter((user) => user.role === 'Artist')
    .map((user) => ({ user, ...artistWork(leads, user.name, month.period) }));
  const isShown = ({ user }: { user: User }) => showing !== NOT_RATED || !isRated(user);
  const admins = allAdmins
    .filter((row) => isShown(row) && (showing !== LATE || row.late > 0))
    .sort((a, b) => {
      if (sorting === 'Booked') return b.booked - a.booked || byName(a, b);
      if (sorting === 'New leads') return b.leads - a.leads || byName(a, b);
      if (sorting === 'Late calls now') return b.late - a.late || byName(a, b);
      return sorting === 'Name' ? byName(a, b) : b.value - a.value || byName(a, b);
    });
  const artists = allArtists.filter(isShown).sort((a, b) => {
    if (sorting === 'Work finished') return b.works - a.works || byName(a, b);
    if (sorting === 'Customer rating') return (b.rating ?? 0) - (a.rating ?? 0) || byName(a, b);
    return sorting === 'Name' ? byName(a, b) : b.amount - a.amount || byName(a, b);
  });

  const inTeam: readonly { user: User }[] = team === 'Executives' ? allAdmins : allArtists;
  const person = inTeam.find(({ user }) => user.name === personName)?.user;
  const unrated = staff.filter((user) => !isRated(user)).length;
  const filtered = Boolean(person || showing !== EVERYONE || sorting !== sorts[0] || !isNow);

  const chooseTeam = (next: Team) => {
    setTeam(next);
    setPersonName('');
  };
  const clearFilters = () => {
    setPersonName('');
    setShow(EVERYONE);
    setSort('');
    setChosen('');
  };
  const callsLink = (user: User) =>
    `/follow-ups?view=overdue&executive=${encodeURIComponent(user.name)}`;
  const rateLabel = (user: User) =>
    `${isRated(user) ? 'Change rating for' : 'Rate'} ${user.name}, ${branch}`;

  const name = {
    header: 'Name',
    render: ({ user }: { user: User }) => (
      <div>
        <button
          type="button"
          className="text-button staff-name"
          aria-label={`See ${user.name}`}
          onClick={() => setPersonName(user.name)}
        >
          {user.name}
        </button>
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
            aria-label={rateLabel(user)}
            onClick={() => setRating(user)}
          >
            {given ? 'Change' : 'Rate'}
          </Button>
        </div>
      );
    },
  };

  const bestBooked = best(allAdmins.map(({ booked }) => booked));
  const bestValue = best(allAdmins.map(({ value }) => value));
  const adminColumns: readonly Column<(typeof admins)[number]>[] = [
    name,
    { header: 'New leads', render: (row) => row.leads },
    { header: 'Booked', render: (row) => <Bar value={row.booked} best={bestBooked} /> },
    {
      header: 'Booked amount',
      render: (row) => <Bar value={row.value} best={bestValue} text={formatRupees(row.value)} />,
    },
    ...(isNow
      ? [
          {
            header: 'Late calls now',
            render: (row: (typeof admins)[number]) =>
              row.late > 0 ? (
                <Link className="late" to={callsLink(row.user)} aria-label={`${row.late} late calls of ${row.user.name}`}>
                  {row.late}
                </Link>
              ) : (
                0
              ),
          },
        ]
      : []),
    stars,
  ];

  const bestWorks = best(allArtists.map(({ works }) => works));
  const bestAmount = best(allArtists.map(({ amount }) => amount));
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

  const figuresOf = (user: User): readonly Figure[] => {
    const before = previousPeriod(month.period);
    if (team === 'Executives') {
      const now = adminWork(leads, user.name, month.period);
      const then = adminWork(leads, user.name, before);
      const late = lateCalls(leads, user.name, today);
      return [
        { label: 'New leads', value: now.leads, before: then.leads },
        { label: 'Booked', value: now.booked, before: then.booked },
        { label: 'Booked amount', value: formatRupees(now.value), before: formatRupees(then.value) },
        ...(isNow
          ? [
              {
                label: 'Late calls now',
                value: late > 0 ? <span className="late">{late}</span> : 0,
                ...(late > 0 ? { link: { to: callsLink(user), text: 'See these calls' } } : {}),
              },
            ]
          : []),
      ];
    }
    const now = artistWork(leads, user.name, month.period);
    const then = artistWork(leads, user.name, before);
    const stars = (value: number | null) => (value === null ? 'Not rated' : `${value} of 5`);
    return [
      { label: 'Work finished', value: now.works, before: then.works },
      { label: 'Work amount', value: formatRupees(now.amount), before: formatRupees(then.amount) },
      { label: 'Removal sets', value: now.sets, before: then.sets },
      { label: 'Customer rating', value: stars(now.rating), before: stars(then.rating) },
    ];
  };
  const emptyMessage =
    inTeam.length === 0
      ? `No ${team.toLowerCase()} yet.`
      : showing === NOT_RATED
        ? `All ${team.toLowerCase()} are rated for ${month.name}.`
        : 'Nobody has late calls.';

  return (
    <Card
      title={`Staff performance, ${branch}`}
      description={`${staff.length - unrated} of ${staff.length} rated for ${month.name}`}
    >
      <div className="staff-filters">
        <div className="segments" role="group" aria-label="Team">
          {(['Executives', 'Artists'] as const).map((item) => (
            <button key={item} type="button" aria-pressed={item === team} onClick={() => chooseTeam(item)}>
              {item}
            </button>
          ))}
        </div>
        <SelectField
          label="Employee"
          placeholder={`All ${team.toLowerCase()}`}
          options={inTeam.map(({ user }) => user.name).sort()}
          value={person?.name ?? ''}
          onChange={(event) => setPersonName(event.target.value)}
        />
        <MonthPicker months={months} month={month} onChange={setChosen} />
        {!person && (
          <>
            <SelectField
              label="Show"
              options={shows}
              value={showing}
              onChange={(event) => setShow(event.target.value)}
            />
            <SelectField
              label="Sort by"
              options={sorts}
              value={sorting}
              onChange={(event) => setSort(event.target.value)}
            />
          </>
        )}
        {filtered && (
          <button type="button" className="text-button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>
      {person ? (
        <PersonPerformance
          person={person}
          monthName={month.name}
          rating={ratingOf(person.userId, branch, month.key)}
          rateLabel={rateLabel(person)}
          onRate={() => setRating(person)}
          beforeText={isNow ? 'By this day last month' : 'Month before'}
          figures={figuresOf(person)}
        />
      ) : team === 'Executives' ? (
        <DataTable
          label={`Admin performance, ${branch}`}
          columns={adminColumns}
          rows={admins}
          rowKey={({ user }) => user.userId}
          emptyMessage={emptyMessage}
        />
      ) : (
        <DataTable
          label={`Artist performance, ${branch}`}
          columns={artistColumns}
          rows={artists}
          rowKey={({ user }) => user.userId}
          emptyMessage={emptyMessage}
        />
      )}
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
