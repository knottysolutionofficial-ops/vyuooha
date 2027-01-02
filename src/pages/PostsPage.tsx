import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PostDatesDialog } from '../clients/PostDatesDialog';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { ContactCell, CustomerCell, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { missingForPost, postView, type PostView } from '../leads/workflow';
import type { Lead } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { useToday } from '../utils/useToday';
import { reminderFor } from '../reminders/reminders';

const VIEWS: readonly { view: PostView; label: string; empty: string }[] = [
  { view: 'todo', label: 'To do', empty: 'No posts to do now.' },
  { view: 'upcoming', label: 'Upcoming', empty: 'No posts are planned after today.' },
  { view: 'done', label: 'Done', empty: 'No finished posts yet.' },
];

/** Every post is done here. The lead form has no post fields. */
export function PostsPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params] = useSearchParams();
  const [dating, setDating] = useState<Lead | null>(null);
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
      render: (lead) => {
        const missing = missingForPost(lead);
        if (missing.length === 0) return lead.postStatus === "Don't Post" ? "Don't post" : 'Posted';
        return (
          <ul className="to-do">
            {missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        );
      },
    },
    {
      header: 'IG/FB',
      render: (lead) => {
        const date = lead.igFbPostDate;
        if (!date || lead.leadStatus !== 'Post Pending') return date ? formatDate(date) : 'Not set';
        if (date === today) return <strong>Today</strong>;
        return (
          <div>
            {formatDate(date)}
            {date < today && <span className="cell-note late">Date passed</span>}
          </div>
        );
      },
    },
    {
      header: 'Action',
      render: (lead) => {
        const done = missingForPost(lead).length === 0;
        return (
          <Button
            className={done ? 'button-secondary button-small' : 'button-small'}
            onClick={() => setDating(lead)}
            aria-label={`Edit post for ${lead.customerName}`}
          >
            Edit post
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <div className="page-title">
        <h1>Posts</h1>
        <p>
          {place}. Paid in full. Ask about the post, upload it and share it, then the customer moves
          to Customers.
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
      {dating && <PostDatesDialog lead={dating} choice={dating.postStatus} onClose={() => setDating(null)} />}
    </>
  );
}
