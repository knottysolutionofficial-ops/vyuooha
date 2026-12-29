import { worksOf } from '../billing/added';
import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { BRANCH_COLORS } from '../components/branchColors';
import { Card } from '../components/Card';
import { MonthChart } from '../components/MonthChart';
import { StatCard } from '../components/StatCard';
import { useLeads } from '../leads/LeadsContext';
import { artistOf } from '../leads/workflow';
import { MyPerformance, MyRatings } from '../performance/MyPerformance';
import { artistWork, finishedBy, recentMonths } from '../performance/performance';
import { BRANCHES, type Branch } from '../types/lead';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';

/** For the artists: their next customers, their stars and their work. The details are on My performance. No money or phone numbers,
    as on the My bookings page. */
export function ArtistDashboard() {
  const me = useSignedInUser();
  const leads = filterByBranch(useLeads().leads, me.branch);
  const today = useToday();
  const months = recentMonths(today);
  const [chosen, setChosen] = useState('');
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  const waiting = leads.filter(
    (lead) =>
      artistOf(lead) === me.name &&
      lead.bookingStatus === 'Advance Received' &&
      !lead.bookingCompletedDate,
  );
  const branches = BRANCHES.filter((item) => item === me.branch);
  const figuresIn = (branch: Branch) => {
    const work = artistWork(filterByBranch(leads, branch), me.name, month.period);
    return [
      { label: 'Work finished', value: work.works },
      { label: 'Removal sets', value: work.sets },
      {
        label: 'Customer rating',
        value: work.rating === null ? 'Not rated' : `${work.rating} of 5`,
      },
    ];
  };

  return (
    <>
      <dl className="stats pair">
        <StatCard
          label="Appointments today"
          value={waiting.filter((lead) => lead.appointmentDate === today).length}
          hint="See my bookings"
          to="/my-bookings"
        />
        <StatCard
          label="Customers booked with me"
          value={waiting.length}
          hint="Work not finished yet"
          to="/my-bookings"
        />
      </dl>
      <MyPerformance
        months={months}
        month={month}
        onMonth={setChosen}
        branches={branches}
        figuresIn={figuresIn}
      />
      <div className="charts">
        <Card title="My work by month">
          <MonthChart
            label="My work by month"
            months={months}
            series={branches.map((item) => ({
              name: item,
              color: BRANCH_COLORS[item],
              values: months.map(
                ({ period }) => worksOf(finishedBy(filterByBranch(leads, item), me.name, period)).length,
              ),
            }))}
          />
        </Card>
        <MyRatings months={months} branches={branches} />
      </div>
    </>
  );
}
