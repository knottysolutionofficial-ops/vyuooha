import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { ContactCell, CustomerCell, serviceText, StatusCell } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { LogCallDialog } from '../leads/LogCallDialog';
import {
  byFollowUpPriority,
  followUpView,
  lastRemark,
  type FollowUpView,
} from '../leads/workflow';
import type { Lead } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';

const VIEWS: readonly { view: FollowUpView; label: string; empty: string }[] = [
  { view: 'overdue', label: 'Overdue', empty: 'Nothing is overdue.' },
  { view: 'today', label: 'Today', empty: 'No follow-ups left for today.' },
  { view: 'upcoming', label: 'Upcoming', empty: 'No upcoming follow-ups.' },
  { view: 'no-date', label: 'No date', empty: 'Every open lead has a follow-up date.' },
];

export function FollowUpsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params] = useSearchParams();
  const [calling, setCalling] = useState<Lead | null>(null);
  const today = useToday();

  const inBranch = filterByBranch(leads, branch);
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
        return (
          <div>
            {formatDate(lead.followUpDate)}
            {late > 0 && (
              <span className="cell-note late">{late === 1 ? '1 day late' : `${late} days late`}</span>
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
        tabs={VIEWS.map(({ view, label }) => ({
          view,
          label,
          count: inView(view).length,
          alert: view === 'overdue' || view === 'no-date',
        }))}
        current={current.view}
      />
      <Card title={current.label} description={`${rows.length} to call`}>
        <DataTable
          label="Follow-ups"
          columns={columns}
          rows={rows}
          rowKey={(lead) => lead.leadId}
          emptyMessage={current.empty}
        />
      </Card>
      {calling && (
        <LogCallDialog key={calling.leadId} lead={calling} onClose={() => setCalling(null)} />
      )}
    </>
  );
}
