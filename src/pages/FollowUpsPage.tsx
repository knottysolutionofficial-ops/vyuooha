import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { withoutPages } from '../components/Paged';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { ViewTabs } from '../components/ViewTabs';
import { seesBothBranches } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { matchesSearch } from '../clients/people';
import { useLayout } from '../layout/AppLayout';
import { followUpItems, recordLines, type FollowUpItem } from '../leads/callLog';
import { CallRecordList } from '../leads/CallRecordList';
import { FollowUpCalendar, TONES } from '../leads/FollowUpCalendar';
import { ContactCell, CustomerCell, serviceText, StatusCell } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { LogCallDialog } from '../leads/LogCallDialog';
import { periodFrom } from '../reports/report';
import {
  byFollowUpPriority,
  followUpDatesOf,
  followUpView,
  lastRemark,
  type FollowUpView,
} from '../leads/workflow';
import { SERVICES, type Lead } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';

const VIEWS: readonly { view: FollowUpView; label: string; empty: string }[] = [
  { view: 'overdue', label: 'Overdue', empty: 'Nothing is overdue.' },
  { view: 'today', label: 'Today', empty: 'No follow-ups left for today.' },
  { view: 'upcoming', label: 'Upcoming', empty: 'No upcoming follow-ups.' },
  { view: 'no-date', label: 'No date', empty: 'Every open lead has a follow-up date.' },
];

/** One row for each follow-up date, also the ones already called. */
const ALL_COLUMNS: readonly Column<FollowUpItem>[] = [
  { header: 'Follow-up date', render: ({ date }) => <strong>{formatDate(date)}</strong> },
  { header: 'Customer', render: ({ lead }) => <CustomerCell lead={lead} /> },
  { header: 'Contact', render: ({ lead }) => <ContactCell lead={lead} /> },
  { header: 'Service', render: ({ lead }) => serviceText(lead) },
  { header: 'Executive', render: ({ lead }) => lead.executive },
  {
    header: 'Result',
    render: ({ state, record }) => (
      <div>
        <span className={`badge badge-${TONES[state]}`}>{state}</span>
        {record && <span className="cell-note">{record.what}</span>}
      </div>
    ),
  },
];

export function FollowUpsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const me = useSignedInUser();
  const [params, setParams] = useSearchParams();
  // Not kept in the address, because it can be an Aadhaar number
  const [search, setSearch] = useState('');
  const [calling, setCalling] = useState<Lead | null>(null);
  const today = useToday();

  const setMany = (values: Record<string, string>) => {
    const next = withoutPages(params);
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace: true });
  };
  const filter = (name: string) => ({
    value: params.get(name) ?? '',
    onChange: (event: { target: { value: string } }) => setMany({ [name]: event.target.value }),
  });
  const service = filter('service');
  const executive = filter('executive');
  const allInBranch = filterByBranch(leads, branch);
  const matching = allInBranch.filter(
    (lead) => matchesSearch(lead, search) && (!service.value || lead.service === service.value),
  );
  const inBranch = matching.filter(
    (lead) => !executive.value || lead.executive === executive.value,
  );
  const asked = params.get('view');
  const history = asked === 'all' || asked === 'calendar' || asked === 'record' ? asked : null;
  const items = followUpItems(inBranch, today);
  const date = filter('date');
  const allItems = items
    .filter((item) => !date.value || item.date === date.value)
    .sort((a, b) => b.date.localeCompare(a.date));
  const lines = history
    ? recordLines(matching).filter(({ record }) => !executive.value || record.by === executive.value)
    : [];
  const executives = [
    ...new Set([
      ...allInBranch.map((lead) => lead.executive),
      ...allInBranch.flatMap((lead) => (lead.callLog ?? []).map(({ by }) => by)),
    ]),
  ]
    .filter(Boolean)
    .sort();
  const filtered = Boolean(search || service.value || executive.value);
  const inView = (view: FollowUpView) =>
    inBranch.filter((lead) => followUpView(lead, today) === view);
  const current = VIEWS.find(({ view }) => view === params.get('view')) ?? {
    view: 'today' as const,
    label: 'Today',
    empty: 'No follow-ups left for today.',
  };
  const rows = inView(current.view).sort(byFollowUpPriority);

  const columns: readonly Column<Lead>[] = [
    { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
    { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
    { header: 'Service', render: serviceText },
    { header: 'Status', render: (lead) => <StatusCell lead={lead} /> },
    {
      header: 'Follow-up',
      render: (lead) => {
        if (!lead.followUpDate) return 'Not set';
        const late = daysBetween(lead.followUpDate, today);
        const earlier = followUpDatesOf(lead).slice(0, -1);
        return (
          <div>
            {formatDate(lead.followUpDate)}
            {late > 0 && (
              <span className="cell-note late">{late === 1 ? '1 day late' : `${late} days late`}</span>
            )}
            {earlier.length > 0 && (
              <span className="cell-note pre-line">
                {`Earlier:\n${earlier.map(formatDate).join('\n')}`}
              </span>
            )}
          </div>
        );
      },
    },
    { header: 'Last remark', render: (lead) => lastRemark(lead) || 'None' },
    {
      header: 'Action',
      render: (lead) => (
        <Button
          className="button-secondary button-small"
          aria-label={`Log call with ${lead.customerName}`}
          onClick={() => setCalling(lead)}
        >
          Log call
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="page-title">
        <h1>Follow-ups</h1>
        <p>{place}</p>
      </div>
      <ViewTabs
        label="Follow-up lists"
        tabs={[
          ...VIEWS.map(({ view, label }) => ({
            view,
            label,
            count: inView(view).length,
            alert: view === 'overdue' || view === 'no-date',
          })),
          { view: 'all' as const, label: 'All', count: items.length },
          { view: 'calendar' as const, label: 'Calendar' },
          { view: 'record' as const, label: 'Call record' },
        ]}
        current={history ?? current.view}
      />
      <div className="form-grid filters follow-up-filters">
        <TextField
          label="Search"
          type="search"
          placeholder="Name, mobile or lead ID"
          autoComplete="off"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setMany({});
          }}
        />
        <SelectField label="Service" options={SERVICES} placeholder="All services" {...service} />
        {seesBothBranches(me.role) && executives.length > 1 && (
          <SelectField label="Executive" options={executives} placeholder="Everyone" {...executive} />
        )}
        {history === 'all' && <TextField label="Date" type="date" {...date} />}
      </div>
      {history === 'all' ? (
        <Card
          title="All follow-ups"
          description={`${allItems.length} ${allItems.length === 1 ? 'follow-up' : 'follow-ups'}`}
        >
          <DataTable
            label="All follow-ups"
            columns={ALL_COLUMNS}
            rows={allItems}
            rowKey={({ key }) => key}
            emptyMessage={
              filtered || date.value ? 'No follow-ups match these filters.' : 'No follow-ups yet.'
            }
          />
        </Card>
      ) : history === 'calendar' ? (
        <FollowUpCalendar
          items={items}
          calls={lines.filter(({ record }) => record.call && !record.undone)}
        />
      ) : history === 'record' ? (
        <CallRecordList
          items={items}
          lines={lines}
          period={periodFrom(params, today)}
          today={today}
          onPeriod={({ from, to }) => setMany({ from, to })}
        />
      ) : (
        <Card title={current.label} description={`${rows.length} to call`}>
          <DataTable
            label="Follow-ups"
            columns={columns}
            rows={rows}
            rowKey={(lead) => lead.leadId}
            emptyMessage={filtered ? 'No follow-ups match these filters.' : current.empty}
          />
        </Card>
      )}
      {calling && (
        <LogCallDialog key={calling.leadId} lead={calling} onClose={() => setCalling(null)} />
      )}
    </>
  );
}
