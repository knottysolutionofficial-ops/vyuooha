import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PostChoice, SharedCheckbox, UploadedCheckbox } from '../clients/DoneCheckboxes';
import { PostDatesDialog } from '../clients/PostDatesDialog';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { ContactCell, CustomerCell, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { postView, type PostView } from '../leads/workflow';
import type { IsoDate, Lead, PostStatus } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';
import { reminderFor } from '../reminders/reminders';

const VIEWS: readonly { view: PostView; label: string; empty: string }[] = [
  { view: 'todo', label: 'To do', empty: 'No posts to do now.' },
  { view: 'upcoming', label: 'Upcoming', empty: 'No posts are planned after today.' },
  { view: 'done', label: 'Done', empty: 'No finished posts yet.' },
];

const dateText = (date: IsoDate | null) => (date ? formatDate(date) : 'Not set');

/** Every post is done here. The lead form has no post fields. */
export function PostsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params] = useSearchParams();
  const [dating, setDating] = useState<{ lead: Lead; choice: PostStatus | null } | null>(null);
  const today = useToday();

  const inBranch = filterByBranch(leads, branch);
  const inView = (view: PostView) => inBranch.filter((lead) => postView(lead, today) === view);
  const current = VIEWS.find(({ view }) => view === params.get('view')) ?? {
    view: 'todo' as const,
    label: 'To do',
    empty: 'No posts to do now.',
  };
  // Oldest first. Finished ones show the latest first
  const rows = inView(current.view).sort(
    (a, b) =>
      (a.igFbPostDate ?? a.bookingCompletedDate ?? '').localeCompare(
        b.igFbPostDate ?? b.bookingCompletedDate ?? '',
      ) *
      (current.view === 'done' ? -1 : 1),
  );

  const columns: readonly Column<Lead>[] = [
    { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
    { header: 'Service', render: serviceText },
    {
      header: 'Work done',
      render: ({ bookingCompletedDate, leadStatus }) => {
        if (!bookingCompletedDate) return 'Not set';
        const days = daysBetween(bookingCompletedDate, today);
        return (
          <div>
            {days === 0 ? <strong>Today</strong> : formatDate(bookingCompletedDate)}
            {leadStatus === 'Post Pending' && days > 0 && (
              <span className="cell-note late">{days === 1 ? '1 day ago' : `${days} days ago`}</span>
            )}
          </div>
        );
      },
    },
    { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
    {
      header: 'Post?',
      render: (lead) => (
        <PostChoice lead={lead} onWanted={(choice) => setDating({ lead, choice })} />
      ),
    },
    {
      header: 'IG/FB',
      render: (lead) => {
        const date = lead.igFbPostDate;
        if (!date || lead.leadStatus !== 'Post Pending') return dateText(date);
        if (date === today) return <strong>Today</strong>;
        return (
          <div>
            {formatDate(date)}
            {date < today && <span className="cell-note late">Date passed</span>}
          </div>
        );
      },
    },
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
          <Button
            className="button-secondary button-small"
            onClick={() => setDating({ lead, choice: lead.postStatus })}
            aria-label={`Edit post for ${lead.customerName}`}
          >
            Edit post
          </Button>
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
          isLate={(lead) => reminderFor(lead, today) === 'post-late'}
          emptyMessage={current.empty}
        />
      </Card>
      {dating && <PostDatesDialog {...dating} onClose={() => setDating(null)} />}
    </>
  );
}
