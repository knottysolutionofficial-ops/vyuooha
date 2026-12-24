import { useSearchParams } from 'react-router-dom';
import { Card } from '../components/Card';
import { CheckboxField } from '../components/CheckboxField';
import { DataTable, type Column } from '../components/DataTable';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { useNotify } from '../layout/NoticeContext';
import { CustomerCell, LeadLink, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { postView, type PostView } from '../leads/workflow';
import type { IsoDate, Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';

const VIEWS: readonly { view: PostView; label: string; empty: string }[] = [
  { view: 'plan', label: 'To plan', empty: 'Every completed job has a post date.' },
  { view: 'today', label: 'Today', empty: 'No posts are due today.' },
  { view: 'upcoming', label: 'Upcoming', empty: 'No posts are planned after today.' },
  { view: 'past', label: 'Earlier', empty: 'No earlier posts.' },
];

const dateText = (date: IsoDate | null) => (date ? formatDate(date) : 'Not set');

export function PostsPage() {
  const { branch, place } = useLayout();
  const { leads, updateLead } = useLeads();
  const notify = useNotify();
  const [params] = useSearchParams();
  const today = toIsoDate(new Date());

  const inBranch = filterByBranch(leads, branch);
  const inView = (view: PostView) => inBranch.filter((lead) => postView(lead, today) === view);
  const current = VIEWS.find(({ view }) => view === params.get('view')) ?? {
    view: 'today' as const,
    label: 'Today',
    empty: 'No posts are due today.',
  };
  const rows = inView(current.view).sort(
    (a, b) =>
      (a.igFbPostDate ?? '').localeCompare(b.igFbPostDate ?? '') *
      (current.view === 'past' ? -1 : 1),
  );

  const columns: readonly Column<Lead>[] = [
    { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
    { header: 'Service', render: serviceText },
    { header: 'Face', render: (lead) => lead.postStatus ?? 'Not decided' },
    { header: 'IG/FB', render: (lead) => dateText(lead.igFbPostDate) },
    { header: 'YouTube', render: (lead) => dateText(lead.ytPostDate) },
    { header: 'Main page', render: (lead) => dateText(lead.mainPageDate) },
    {
      header: 'Client',
      render: (lead) => (
        <CheckboxField
          label="Shared"
          aria-label={`Shared with ${lead.customerName}`}
          checked={lead.clientPostShared}
          onChange={(event) => {
            const shared = event.target.checked;
            const undo = updateLead(lead, { clientPostShared: shared });
            notify(
              `Post ${shared ? 'marked as shared' : 'marked as not shared'} with ${lead.customerName}.`,
              undo,
            );
          }}
        />
      ),
    },
    {
      header: 'Action',
      render: (lead) => (
        <LeadLink
          lead={lead}
          section="posts"
          className="button button-secondary button-small"
          label={`Set dates for ${lead.customerName}`}
        >
          Set dates
        </LeadLink>
      ),
    },
  ];

  return (
    <>
      <div className="page-title">
        <h1>Posts</h1>
        <p>{place}. Completed jobs, listed by their Instagram/Facebook date.</p>
      </div>
      <ViewTabs
        label="Post lists"
        tabs={VIEWS.map(({ view, label }) => ({ view, label, count: inView(view).length }))}
        current={current.view}
      />
      <Card title={current.label}>
        <DataTable
          label="Posts"
          columns={columns}
          rows={rows}
          rowKey={(lead) => lead.leadId}
          emptyMessage={current.empty}
        />
      </Card>
    </>
  );
}
