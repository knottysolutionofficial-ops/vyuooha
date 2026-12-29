import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { BRANCH_COLORS } from '../components/branchColors';
import { Card } from '../components/Card';
import { MonthChart } from '../components/MonthChart';
import { useLayout } from '../layout/AppLayout';
import { useLeads } from '../leads/LeadsContext';
import { MyPerformance, MyRatings } from '../performance/MyPerformance';
import { adminWork, lateCalls, recentMonths } from '../performance/performance';
import { AttentionCard } from '../reminders/AttentionCard';
import { BRANCHES, type Branch } from '../types/lead';
import { filterByBranch } from '../utils/leads';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';

/** For the admins: how they are doing, then the work waiting for them. */
export function AdminDashboard() {
  const { branch } = useLayout();
  const me = useSignedInUser();
  const { leads } = useLeads();
  const today = useToday();
  const months = recentMonths(today);
  const [chosen, setChosen] = useState('');
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  const branches = BRANCHES.filter((item) => branch === 'All' || item === branch);
  const figuresIn = (item: Branch) => {
    const inBranch = filterByBranch(leads, item);
    const work = adminWork(inBranch, me.name, month.period);
    return [
      { label: 'New leads', value: work.leads },
      { label: 'Booked', value: work.booked },
      { label: 'Booked amount', value: formatRupees(work.value) },
      { label: 'Late calls now', value: lateCalls(inBranch, me.name, today) },
    ];
  };
  return (
    <>
      <MyPerformance
        months={months}
        month={month}
        onMonth={setChosen}
        branches={branches}
        figuresIn={figuresIn}
      />
      <AttentionCard branch={branch} />
      <div className="charts">
        <Card title="My bookings by month">
          <MonthChart
            label="My bookings by month"
            months={months}
            series={branches.map((item) => ({
              name: item,
              color: BRANCH_COLORS[item],
              values: months.map(
                ({ period }) => adminWork(filterByBranch(leads, item), me.name, period).booked,
              ),
            }))}
          />
        </Card>
        <MyRatings months={months} branches={branches} />
      </div>
    </>
  );
}
