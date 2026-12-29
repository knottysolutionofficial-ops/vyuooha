import { useSearchParams } from 'react-router-dom';
import { takesLeads } from '../auth/access';
import { useUsers } from '../auth/UsersContext';
import { Button } from '../components/Button';
import { withoutPages } from '../components/Paged';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { useLeads } from '../leads/LeadsContext';
import { PeriodPicker } from '../reports/PeriodPicker';
import { monthsIn, periodFrom, PLANNED_DAYS, previousPeriod } from '../reports/report';
import { AmountReport, DeliveryReport, OverallReport, WorkDashboard, WorkReport } from '../reports/tabs';
import { formatDate, toIsoDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';

/** The names and the order of the tabs in the studio's own sheet. */
const TABS = [
  { view: 'work', label: 'Daily work report' },
  { view: 'delivery', label: 'OTD delivery' },
  { view: 'dashboard', label: 'Work dashboard' },
  { view: 'amount', label: 'Branch report' },
  { view: 'overall', label: 'Total report' },
] as const;

export function ReportsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const { users } = useUsers();
  const [params, setParams] = useSearchParams();
  const today = toIsoDate(new Date());

  const view = TABS.find((tab) => tab.view === params.get('view'))?.view ?? 'work';
  const period = periodFrom(params, today);
  const previous = previousPeriod(period);
  const target = Number(params.get('target') ?? PLANNED_DAYS);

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
        .filter((user) => takesLeads(user.role) && user.active)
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
    previousLabel:
      monthsIn(period) > 1
        ? 'Earlier'
        : period.from.slice(0, 7) === today.slice(0, 7)
          ? 'Last month'
          : 'Month before',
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
      {view === 'dashboard' && <WorkDashboard {...props} />}
      {view === 'work' && <WorkReport {...props} />}
      {view === 'amount' && <AmountReport {...props} />}
      {view === 'delivery' && (
        <DeliveryReport
          {...props}
          target={Number.isInteger(target) && target >= 0 ? target : PLANNED_DAYS}
          onTargetChange={(value) => change({ target: String(value) })}
        />
      )}
    </>
  );
}
