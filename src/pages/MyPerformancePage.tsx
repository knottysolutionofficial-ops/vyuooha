import { useState } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { useLeads } from '../leads/LeadsContext';
import { ArtistReport } from '../performance/ArtistReport';
import { ExecutiveReport } from '../performance/ExecutiveReport';
import { MonthPicker } from '../performance/MonthPicker';
import { recentMonths } from '../performance/performance';
import { previousPeriod } from '../reports/report';
import { formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';

/** An executive's or artist's report on their own work, so they can see what to do better. It never
    shows or ranks anyone else. */
export function MyPerformancePage() {
  const me = useSignedInUser();
  const leads = filterByBranch(useLeads().leads, me.branch);
  const today = useToday();
  const months = recentMonths(today);
  const [chosen, setChosen] = useState('');
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  const previous = previousPeriod(month.period);
  const props = {
    leads,
    name: me.name,
    month,
    previous,
    previousLabel: month === months.at(-1) ? 'Last month' : 'Month before',
    today,
  };
  return (
    <>
      <div className="page-title">
        <h1>My performance</h1>
        <p>
          {me.name}, {formatDate(month.period.from)} to {formatDate(month.period.to)}. Compared with{' '}
          {formatDate(previous.from)} to {formatDate(previous.to)}. Only you, the manager and the MD see
          this.
        </p>
      </div>
      <MonthPicker months={months} month={month} onChange={setChosen} />
      {me.role === 'Artist' ? <ArtistReport {...props} /> : <ExecutiveReport {...props} />}
    </>
  );
}
