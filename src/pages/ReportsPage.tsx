import { Navigate, useSearchParams } from 'react-router-dom';
import { useSignedInUser } from '../auth/AuthContext';
import { useUsers } from '../auth/UsersContext';
import { Button } from '../components/Button';
import { withoutPages } from '../components/Paged';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { useLeads } from '../leads/LeadsContext';
import { PeriodPicker } from '../reports/PeriodPicker';
import { monthsIn, previousPeriod, thisMonth } from '../reports/report';
import { AmountReport, DeliveryReport, OverallReport, WorkReport } from '../reports/tabs';
import { formatDate, toIsoDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';

const TABS = [
  { view: 'overall', label: 'Overall' },
  { view: 'work', label: 'Work' },
  { view: 'amount', label: 'Amount' },
  { view: 'delivery', label: 'OTD delivery' },
] as const;

const DEFAULT_TARGET = 7;
const isDate = (value: string | null): value is string =>
  value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export function ReportsPage() {
  const me = useSignedInUser();
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const { users } = useUsers();
  const [params, setParams] = useSearchParams();
  const today = toIsoDate(new Date());

  if (me.role !== 'Admin') return <Navigate to="/dashboard" replace />;

  const view = TABS.find((tab) => tab.view === params.get('view'))?.view ?? 'overall';
  const from = params.get('from');
  const to = params.get('to');
  const period = isDate(from) && isDate(to) ? { from, to } : thisMonth(today);
  const previous = previousPeriod(period);
  const target = Number(params.get('target') ?? DEFAULT_TARGET);

  const change = (values: Record<string, string>) => {
    const next = withoutPages(params);
    for (const [name, value] of Object.entries(values)) next.set(name, value);
    setParams(next, { replace: true });
  };

  const inBranch = filterByBranch(leads, branch);
  // Everyone who works there now, and anyone older leads still name
  const executives = [
    ...new Set([
      ...users
        .filter((user) => user.role === 'Executive' && user.active)
        .filter((user) => branch === 'All' || user.branch === branch)
        .map((user) => user.name),
      ...inBranch.map((lead) => lead.executive),
    ]),
  ];
  const props = {
    leads: inBranch,
    executives,
    period,
    previous,
    previousLabel: monthsIn(period) === 1 ? 'Last month' : 'Earlier',
    today,
  };

  return (
    <>
      <div className="page-title page-title-actions">
        <div>
          <h1>Reports</h1>
          <p>
            {place}, {formatDate(period.from)} to {formatDate(period.to)}. Compared with{' '}
            {formatDate(previous.from)} to {formatDate(previous.to)}.
          </p>
        </div>
        <Button className="button-secondary" onClick={() => window.print()}>
          Print
        </Button>
      </div>
      <PeriodPicker period={period} today={today} onChange={(next) => change({ ...next })} />
      <ViewTabs label="Reports" tabs={TABS} current={view} />
      {view === 'overall' && <OverallReport {...props} />}
      {view === 'work' && <WorkReport {...props} />}
      {view === 'amount' && <AmountReport {...props} />}
      {view === 'delivery' && (
        <DeliveryReport
          {...props}
          target={Number.isInteger(target) && target >= 0 ? target : DEFAULT_TARGET}
          onTargetChange={(value) => change({ target: String(value) })}
        />
      )}
    </>
  );
}
