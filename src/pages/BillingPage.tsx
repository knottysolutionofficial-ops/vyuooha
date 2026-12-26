import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { amountsOf } from '../billing/bill';
import { balanceOf, byMethod, isDueNow, paymentsIn, toCollect } from '../billing/ledger';
import { matchesSearch } from '../clients/people';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { withoutPages } from '../components/Paged';
import { TextField } from '../components/TextField';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { ContactCell, CustomerCell, LeadLink, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { PeriodPicker } from '../reports/PeriodPicker';
import { ReportTable } from '../reports/ReportTable';
import { periodFrom } from '../reports/report';
import type { Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';

function BalanceCell({ lead }: { lead: Lead }) {
  const { balance } = amountsOf(lead);
  if (lead.bookingStatus === 'Cancelled') return <span className="muted">Cancelled</span>;
  if (balance < 0) return <span className="late">Give back {formatRupees(-balance)}</span>;
  return balance === 0 ? (
    <span className="badge badge-good">Paid</span>
  ) : (
    <strong className={isDueNow(lead) ? 'late' : undefined}>{formatRupees(balance)}</strong>
  );
}

const COLUMNS: readonly Column<Lead>[] = [
  { header: 'Customer', render: (lead) => <CustomerCell lead={lead} /> },
  { header: 'Contact', render: (lead) => <ContactCell lead={lead} /> },
  { header: 'Service', render: serviceText },
  {
    header: 'Work',
    render: ({ bookingCompletedDate, appointmentDate }) =>
      bookingCompletedDate
        ? `Done ${formatDate(bookingCompletedDate)}`
        : appointmentDate
          ? `Booked for ${formatDate(appointmentDate)}`
          : 'No day fixed',
  },
  { header: 'Total', render: (lead) => formatRupees(amountsOf(lead).total) },
  { header: 'Paid', render: (lead) => formatRupees(amountsOf(lead).paid) },
  { header: 'Balance', render: (lead) => <BalanceCell lead={lead} /> },
  {
    header: 'Action',
    render: (lead) => {
      const collect = lead.bookingStatus !== 'Cancelled' && amountsOf(lead).balance > 0;
      return (
        <LeadLink
          lead={lead}
          page="bill"
          className="button button-secondary button-small"
          label={`${collect ? 'Take payment' : 'Open bill'}: ${lead.customerName}`}
        >
          {collect ? 'Take payment' : 'Open bill'}
        </LeadLink>
      );
    },
  },
];

const lastPaid = (lead: Lead) =>
  lead.bill?.payments.reduce((last, { date }) => (date > last ? date : last), '') ?? '';

/** All the money in one place: what is still to come, every bill and every payment. */
export function BillingPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params, setParams] = useSearchParams();
  // Not kept in the address, because it can be an Aadhaar number
  const [search, setSearch] = useState('');
  const today = useToday();

  const view = params.get('view');
  const current = view === 'bills' || view === 'payments' ? view : 'collect';
  const inBranch = filterByBranch(leads, branch);
  const unpaid = toCollect(inBranch);
  const bills = inBranch
    .filter((lead) => lead.bill)
    .sort((a, b) => lastPaid(b).localeCompare(lastPaid(a)) || b.leadId.localeCompare(a.leadId));

  const found = (lead: Lead) => matchesSearch(lead, search);
  const rows = (current === 'collect' ? unpaid : bills).filter(found);
  const dueNow = balanceOf(unpaid.filter(isDueNow));
  const later = balanceOf(unpaid) - dueNow;

  const period = periodFrom(params, today);
  const lines = paymentsIn(inBranch, period).filter(({ lead }) => found(lead));
  const methods = byMethod(lines);

  return (
    <>
      <div className="page-title">
        <h1>Billing and payments</h1>
        <p>
          {place}. {formatRupees(dueNow)} due now for finished work, {formatRupees(later)} to come from
          booked work.
        </p>
      </div>
      <ViewTabs
        label="Billing lists"
        tabs={[
          { view: 'collect', label: 'To collect', count: unpaid.length },
          { view: 'bills', label: 'All bills', count: bills.length },
          { view: 'payments', label: 'Payments' },
        ]}
        current={current}
      />
      {current === 'payments' && (
        <PeriodPicker
          period={period}
          today={today}
          onChange={({ from, to }) => {
            const next = withoutPages(params);
            next.set('from', from);
            next.set('to', to);
            setParams(next, { replace: true });
          }}
        />
      )}
      <div className="form-grid filters billing-search">
        <TextField
          label="Search"
          type="search"
          placeholder="Name, mobile or lead ID"
          autoComplete="off"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setParams(withoutPages, { replace: true });
          }}
        />
      </div>

      {current === 'payments' ? (
        <>
          <dl className="stats report-stats">
            <div className="stat">
              <dt>Received</dt>
              <dd className="stat-value">
                {formatRupees(methods.reduce((sum, { amount }) => sum + amount, 0))}
              </dd>
            </div>
            {methods.map(({ method, amount }) => (
              <div key={method} className="stat">
                <dt>{method}</dt>
                <dd className="stat-value">{formatRupees(amount)}</dd>
              </div>
            ))}
          </dl>
          <ReportTable
            title="Payments"
            description={`${lines.length} payments`}
            paged
            rows={lines}
            rowKey={({ key }) => key}
            emptyMessage="No payments in this period."
            columns={[
              {
                header: 'Paid on',
                value: ({ payment }) => payment.date,
                render: ({ payment }) => formatDate(payment.date),
              },
              {
                header: 'Customer',
                value: ({ lead }) => lead.customerName,
                render: ({ lead }) => (
                  <LeadLink lead={lead} page="bill">
                    {lead.customerName}
                  </LeadLink>
                ),
              },
              { header: 'Lead ID', value: ({ lead }) => lead.leadId },
              { header: 'Service', value: ({ lead }) => serviceText(lead) },
              { header: 'Branch', value: ({ lead }) => lead.branch },
              { header: 'Method', value: ({ payment }) => payment.method },
              {
                header: 'Amount',
                numeric: true,
                value: ({ payment }) => payment.amount,
                format: formatRupees,
              },
            ]}
          />
        </>
      ) : (
        <Card
          title={current === 'collect' ? 'To collect' : 'All bills'}
          description={`${rows.length} shown`}
        >
          <DataTable
            label={current === 'collect' ? 'Bills to collect' : 'All bills'}
            columns={COLUMNS}
            rows={rows}
            rowKey={(lead) => lead.leadId}
            isLate={isDueNow}
            emptyMessage={
              search
                ? 'No bill matches.'
                : current === 'collect'
                  ? 'Everything is paid.'
                  : 'No bills yet. A bill starts when an advance is taken.'
            }
          />
        </Card>
      )}
    </>
  );
}
