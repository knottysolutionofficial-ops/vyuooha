import { useSearchParams } from 'react-router-dom';
import { PostChoice, SharedCheckbox, UploadedCheckbox } from '../clients/DoneCheckboxes';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { ContactCell, CustomerCell, LeadLink, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { postView, type PostView } from '../leads/workflow';
import type { IsoDate, Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';

const VIEWS: readonly { view: PostView; label: string; empty: string }[] = [
  { view: 'ask', label: 'To ask', empty: 'Every client has been asked about the post.' },
  { view: 'plan', label: 'No date', empty: 'Every wanted post has a date.' },
  { view: 'today', label: 'Today', empty: 'No posts are due today.' },
  { view: 'upcoming', label: 'Upcoming', empty: 'No posts are planned after today.' },
  { view: 'past', label: 'Date passed', empty: 'No post is late.' },
  { view: 'done', label: 'Done', empty: 'No finished posts yet.' },
];

const dateText = (date: IsoDate | null) => (date ? formatDate(date) : 'Not set');

export function PostsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params] = useSearchParams();
  const today = toIsoDate(new Date());

  const inBranch = filterByBranch(leads, branch);
  const inView = (view: PostView) => inBranch.filter((lead) => postView(lead, today) === view);
  const current = VIEWS.find(({ view }) => view === params.get('view')) ?? {
    view: 'ask' as const,
    label: 'To ask',
    empty: 'Every client has been asked about the post.',
  };
  const rows = inView(current.view).sort(
    (a, b) =>
      (a.igFbPostDate ?? '').localeCompare(b.igFbPostDate ?? '') *
      (current.view === 'done' ? -1 : 1),
  );

  const columns: readonly Column<Lead>[] = [
    { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
    { header: 'Service', render: serviceText },
    { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
    { header: 'Post?', render: (lead) => <PostChoice lead={lead} /> },
    { header: 'IG/FB', render: (lead) => dateText(lead.igFbPostDate) },
    { header: 'YouTube', render: (lead) => dateText(lead.ytPostDate) },
    { header: 'Main page', render: (lead) => dateText(lead.mainPageDate) },
    { header: 'Social media', render: (lead) => <UploadedCheckbox lead={lead} /> },
    { header: 'Client', render: (lead) => <SharedCheckbox lead={lead} /> },
    {
      header: 'Action',
      render: (lead) =>
        lead.postStatus === null || lead.postStatus === "Don't Post" ? (
          <span className="muted">None</span>
        ) : (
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
        <p>
          {place}. Paid in full. Ask about the post, upload it and share it, then the customer moves
          to Clients.
        </p>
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
