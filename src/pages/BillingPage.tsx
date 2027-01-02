import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { amountsOf, receivedBetween } from '../billing/bill';
import { balanceOf, byMethod, isDueNow, isPaid, paymentsIn, toCollect } from '../billing/ledger';
import { hasService } from '../billing/added';
import { matchesSearch } from '../clients/people';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { Filters } from '../components/Filters';
import { withoutPages } from '../components/Paged';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { ContactCell, CustomerCell, LeadLink, serviceText } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { PeriodPicker } from '../reports/PeriodPicker';
import { ReportTable } from '../reports/ReportTable';
import { periodFrom, thisMonth } from '../reports/report';
import { SERVICES, type Lead } from '../types/lead';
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

type Show = 'due' | 'paid' | 'all';
const FILTERS: readonly { show: Show; label: string; empty: string }[] = [
  { show: 'due', label: 'Balance due', empty: 'Everything is paid.' },
  { show: 'paid', label: 'Paid', empty: 'No paid bills yet.' },
  { show: 'all', label: 'All', empty: 'No bills yet. A bill starts when an advance is taken.' },
];

/** The day in the Work column: when it was done, or else when it is booked for. */
const workDay = (lead: Lead) => lead.bookingCompletedDate ?? lead.appointmentDate;

const lastPaid = (lead: Lead) =>
  lead.bill?.payments.reduce((last, { date }) => (date > last ? date : last), '') ?? '';

/** All the money in one place: every bill, opening on those with a balance, and every payment. */
export function BillingPage() {
  const { branch, place } = useLayout();
  const { leads } = useLeads();
  const [params, setParams] = useSearchParams();
  // Not kept in the address, because it can be an Aadhaar number
  const [search, setSearch] = useState('');
  const today = useToday();

  const current = params.get('view') === 'payments' ? 'payments' : 'bills';
  const asked = params.get('show');
  const show = asked === 'paid' || asked === 'all' ? asked : 'due';
  const inBranch = filterByBranch(leads, branch);
  const unpaid = toCollect(inBranch);
  const bills = inBranch
    .filter((lead) => lead.bill)
    .sort((a, b) => lastPaid(b).localeCompare(lastPaid(a)) || b.leadId.localeCompare(a.leadId));

  const setParam = (name: string, value: string) =>
    setParams(
      (now) => {
        const next = withoutPages(now);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  const service = params.get('service') ?? '';
  const workFrom = params.get('work-from') ?? '';
  const workTo = params.get('work-to') ?? '';
  const found = (lead: Lead) =>
    matchesSearch(lead, search) &&
    (!service || hasService(lead, service));
  const onDays = (lead: Lead) => {
    const day = workDay(lead);
    if (!workFrom && !workTo) return true;
    return day !== null && (!workFrom || day >= workFrom) && (!workTo || day <= workTo);
  };
  const lists = { due: unpaid, paid: bills.filter(isPaid), all: bills };
  const inList = (value: Show) => lists[value].filter((lead) => found(lead) && onDays(lead));
  const rows = inList(show);
  const filtered = Boolean(search || service || workFrom || workTo);
  const filter = (value: Show) =>
    setParams(
      (now) => {
        const next = withoutPages(now);
        next.set('show', value);
        return next;
      },
      { replace: true },
    );
  const dueNow = balanceOf(unpaid.filter(isDueNow));
  const later = balanceOf(unpaid) - dueNow;

  const month = thisMonth(today);
  // Paid for work that is still to be done
  const advances = inBranch
    .filter((lead) => lead.bookingStatus === 'Advance Received' && !lead.bookingCompletedDate)
    .reduce((sum, lead) => sum + amountsOf(lead).paid, 0);

  const period = periodFrom(params, today);
  const lines = paymentsIn(inBranch, period).filter(({ lead }) => found(lead));
  const methods = byMethod(lines);

  return (
    <>
      <div className="page-title">
        <h1>Billing and Payments</h1>
        <p>
          {place}. {formatRupees(dueNow)} due now for finished work, {formatRupees(later)} to come from
          booked work.
        </p>
      </div>
      <dl className="stats report-stats">
        {(
          [
            ['Collected this month', receivedBetween(inBranch, month.from, month.to)],
            ['Outstanding', balanceOf(unpaid)],
            ['Advance received', advances],
          ] as const
        ).map(([label, amount]) => (
          <div key={label} className="stat">
            <dt>{label}</dt>
            <dd className="stat-value">{formatRupees(amount)}</dd>
          </div>
        ))}
      </dl>
      <ViewTabs
        label="Billing lists"
        tabs={[
          { view: 'bills', label: 'Bills' },
          { view: 'payments', label: 'Payments received' },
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
      <Filters
        className="billing-search"
        active={[service, ...(current === 'bills' ? [workFrom, workTo] : [])].filter(Boolean).length}
        search={
          <TextField
            label="Search"
            type="search"
            placeholder="Name, mobile or lead ID"
            autoComplete="off"
            value={search}
            onChange={(event) => {
              const text = event.target.value;
              setSearch(text);
              // A search looks through every bill, and clearing it goes back to the balances
              if (current === 'payments' || Boolean(text) === Boolean(search)) {
                setParams(withoutPages, { replace: true });
              } else filter(text ? 'all' : 'due');
            }}
          />
        }
        after={
          current === 'bills' && (
            <div className="segments billing-filter" role="group" aria-label="Show bills">
              {FILTERS.map((item) => (
                <button
                  key={item.show}
                  type="button"
                  aria-pressed={item.show === show}
                  onClick={() => filter(item.show)}
                >
                  {item.label} <span className="count">{inList(item.show).length}</span>
                </button>
              ))}
            </div>
          )
        }
      >
        <SelectField
          label="Service"
          options={SERVICES}
          placeholder="All services"
          value={service}
          onChange={(event) => setParam('service', event.target.value)}
        />
        {current === 'bills' && (
          <>
            <TextField
              label="Work date from"
              type="date"
              max={workTo || undefined}
              value={workFrom}
              onChange={(event) => setParam('work-from', event.target.value)}
            />
            <TextField
              label="Work date to"
              type="date"
              min={workFrom || undefined}
              value={workTo}
              onChange={(event) => setParam('work-to', event.target.value)}
            />
          </>
        )}
      </Filters>

      {current === 'payments' ? (
        <>
          <dl className="stats report-stats plain-stats">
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
            title="Payments received"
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
          title={show === 'all' ? 'All bills' : (FILTERS.find((item) => item.show === show)?.label ?? 'Bills')}
          description={`${rows.length} shown`}
        >
          <DataTable
            label="Bills"
            columns={COLUMNS}
            rows={rows}
            rowKey={(lead) => lead.leadId}
            isLate={isDueNow}
            emptyMessage={
              filtered ? 'No bill matches.' : FILTERS.find((item) => item.show === show)?.empty ?? ''
            }
          />
        </Card>
      )}
    </>
  );
}
