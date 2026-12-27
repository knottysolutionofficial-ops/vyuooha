import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { BackupNotice } from '../backup/BackupNotice';
import { Card } from '../components/Card';
import { CategoryBarChart } from '../components/CategoryBarChart';
import { DataTable, type Column } from '../components/DataTable';
import { StatCard } from '../components/StatCard';
import { useLayout } from '../layout/AppLayout';
import { ContactCell, CustomerCell, StatusCell } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { AttentionCard } from '../reminders/AttentionCard';
import { TargetCard } from '../target/TargetCard';
import { SERVICES, SOURCES, type Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { countBy, filterByBranch, followUpsDueOn, getDashboardStats } from '../utils/leads';
import { useToday } from '../utils/useToday';

const FOLLOW_UP_COLUMNS: readonly Column<Lead>[] = [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
  { header: 'Service', render: (lead) => lead.service },
  { header: 'Status', render: (lead) => <StatusCell lead={lead} /> },
  {
    header: 'Follow-up date',
    render: (lead) => (lead.followUpDate ? formatDate(lead.followUpDate) : 'Not set'),
  },
  { header: 'Admin', render: (lead) => lead.executive },
];

export function DashboardPage() {
  const { branch, place } = useLayout();
  const me = useSignedInUser();
  const posts = can(me, 'posts');
  const { leads: allLeads } = useLeads();
  const today = useToday();

  const leads = filterByBranch(allLeads, branch);
  const stats = getDashboardStats(leads, today);
  const dueToday = followUpsDueOn(leads, today);

  return (
    <>
      <div className="page-title">
        <h1>Dashboard</h1>
        <p>
          {place}, {formatDate(today)}
        </p>
      </div>

      <BackupNotice />
      <AttentionCard branch={branch} />

      {can(me, 'manage') && branch !== 'All' && (
        <TargetCard key={branch} branch={branch} leads={leads} />
      )}

      <dl className={posts ? 'stats' : 'stats stats-few'}>
        <StatCard
          label="New leads"
          value={stats.newLeads}
          hint="Not contacted yet"
          to="/leads?status=New"
        />
        <StatCard
          label="Follow-ups due today"
          value={stats.dueToday}
          hint="Call list"
          to="/follow-ups?view=today"
        />
        <StatCard
          label="Overdue follow-ups"
          value={stats.overdue}
          hint="Date has passed"
          to="/follow-ups?view=overdue"
          alert={stats.overdue > 0}
        />
        {posts && (
          <StatCard
            label="Posts due today"
            value={stats.postsDueToday}
            hint="Instagram, Facebook"
            to="/posts"
          />
        )}
        <StatCard
          label="Appointments booked"
          value={stats.booked}
          hint="Advance paid"
          to="/bookings"
        />
        {posts && (
          <StatCard
            label="Post pending"
            value={stats.postPending}
            hint="Paid in full"
            to="/posts"
          />
        )}
        <StatCard
          label="Completed"
          value={stats.completed}
          hint="Work done, fully paid"
          to="/bookings?view=completed"
        />
      </dl>

      <div className="charts">
        <Card title="Leads by source" description={`${leads.length} leads`}>
          <CategoryBarChart
            label="Leads by source"
            data={countBy(leads, SOURCES, (lead) => lead.source)}
          />
        </Card>
        <Card title="Leads by service" description={`${leads.length} leads`}>
          <CategoryBarChart
            label="Leads by service"
            data={countBy(leads, SERVICES, (lead) => lead.service)}
          />
        </Card>
      </div>

      <Card title="Today's follow-ups" description={`${dueToday.length} due`}>
        <DataTable
          label="Today's follow-ups"
          columns={FOLLOW_UP_COLUMNS}
          rows={dueToday}
          rowKey={(lead) => lead.leadId}
          emptyMessage="No follow-ups due today."
        />
      </Card>
    </>
  );
}
