import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAttendance } from '../attendance/AttendanceContext';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { useUsers } from '../auth/UsersContext';
import { receivedBetween } from '../billing/bill';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CategoryBarChart } from '../components/CategoryBarChart';
import { DataTable, type Column } from '../components/DataTable';
import { SelectField } from '../components/SelectField';
import { useNotify } from '../layout/NoticeContext';
import { useLeads } from '../leads/LeadsContext';
import { MonthPicker } from '../performance/MonthPicker';
import { recentMonths } from '../performance/performance';
import type { Branch } from '../types/lead';
import { formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { formatRupees, signedRupees } from '../utils/money';
import { useToday } from '../utils/useToday';
import { ExpenseDialog } from './ExpenseDialog';
import { byCategory, monthlyDue, spendingIn, totalOf, type Expense, type Spending } from './expenses';
import { useStock } from './StockContext';
import { tidy } from './stock';

/** What a branch spent in a month. The manager and MD also see it beside the money that came in. */
export function ExpenseList({ branch }: { branch: Branch }) {
  const { expenses, entries, deleteExpense } = useStock();
  const { leads } = useLeads();
  const { payslips } = useAttendance();
  const { users } = useUsers();
  const manages = can(useSignedInUser(), 'manage');
  const notify = useNotify();
  const today = useToday();
  const months = recentMonths(today, 12);
  const [chosen, setChosen] = useState('');
  const [category, setCategory] = useState('');
  const [paid, setPaid] = useState('');
  const [open, setOpen] = useState<{ expense?: Expense; like?: Expense } | null>(null);
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  const all = spendingIn(expenses, entries, branch, month.key);
  const rows = all.filter(
    (item) =>
      (!category || item.category === category) && (!paid || (paid === 'Paid') === Boolean(item.method)),
  );
  const due = month === months.at(-1) ? monthlyDue(expenses, branch, today) : [];

  const spent = totalOf(all);
  // Salaries are only for the manager and MD to see
  const salaries = payslips
    .filter((slip) => slip.month === month.key)
    .filter((slip) => (slip.branch ?? users.find(({ userId }) => userId === slip.userId)?.branch) === branch)
    .reduce((sum, { pay }) => sum + pay.payable, 0);
  const received = receivedBetween(filterByBranch(leads, branch), month.period.from, month.period.to);
  const figures: readonly (readonly [string, string])[] = [
    ['Spent', formatRupees(spent)],
    ['Not paid yet', formatRupees(totalOf(all.filter(({ method }) => !method)))],
    ...(manages
      ? ([
          ['Salaries', formatRupees(salaries)],
          ['Money received', formatRupees(received)],
          ['Left over', signedRupees(tidy(received - spent - salaries))],
        ] as const)
      : []),
  ];

  const columns: readonly Column<Spending>[] = [
    { header: 'Date', render: ({ date }) => formatDate(date) },
    {
      header: 'What for',
      render: (item) => (
        <div>
          <strong>{item.category}</strong>
          {item.expense?.monthly && <span className="cell-note">Every month</span>}
          {item.note && <span className="cell-note">{item.note}</span>}
        </div>
      ),
    },
    { header: 'Paid to', render: ({ paidTo }) => paidTo || <span className="muted">Not set</span> },
    { header: 'Amount', render: ({ amount }) => <strong>{formatRupees(amount)}</strong> },
    {
      header: 'Paid by',
      render: ({ method }) => method || <span className="badge badge-warm">Not paid yet</span>,
    },
    { header: 'Saved by', render: ({ by }) => by },
    ...(manages
      ? [
          {
            header: 'Action',
            render: ({ expense, category: name, date }: Spending) =>
              expense ? (
                <div className="lead-buttons">
                  <Button
                    className="button-secondary button-small"
                    aria-label={`Edit ${name}, ${formatDate(date)}`}
                    onClick={() => setOpen({ expense })}
                  >
                    Edit
                  </Button>
                  <button
                    type="button"
                    className="text-button"
                    aria-label={`Delete ${name}, ${formatDate(date)}`}
                    onClick={() => notify(`${name} deleted.`, deleteExpense(expense.id))}
                  >
                    Delete
                  </button>
                </div>
              ) : (
                <Link to="/stock?view=purchases">See purchases</Link>
              ),
          },
        ]
      : []),
  ];

  return (
    <>
      <Card title="Expenses" description={month.name}>
        <div className="staff-filters">
          <MonthPicker months={months} month={month} onChange={setChosen} />
          <SelectField
            label="What for"
            placeholder="Everything"
            options={byCategory(all).map(({ label }) => label)}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          />
          <SelectField
            label="Payment"
            placeholder="All"
            options={['Paid', 'Not paid yet']}
            value={paid}
            onChange={(event) => setPaid(event.target.value)}
          />
          <Button onClick={() => setOpen({})}>Add expense</Button>
        </div>
        {due.length > 0 && (
          <ul className="callout plain-list monthly-due" aria-label="Monthly expenses to add">
            {due.map((item) => (
              <li key={item.id}>
                <span>
                  {item.category}
                  {item.paidTo && `, ${item.paidTo}`} is not in {month.name} yet
                </span>
                <Button
                  className="button-secondary button-small"
                  aria-label={`Add ${item.category} for ${month.name}`}
                  onClick={() => setOpen({ like: item })}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        )}
        <dl className="stats report-stats">
          {figures.map(([label, value]) => (
            <div key={label} className="stat">
              <dt>{label}</dt>
              <dd className="stat-value">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="field-hint">
          Stock purchases are included.
          {manages &&
            ' Salaries come from the payslips of this month, so they show after you give them. Left over is the money received, less what was spent and the salaries.'}
        </p>
        <DataTable
          label="Expenses"
          columns={columns}
          rows={rows}
          rowKey={({ id }) => id}
          emptyMessage={all.length > 0 ? 'No expenses match.' : `No expenses in ${month.name}.`}
        />
      </Card>
      {all.length > 0 && (
        <Card title="Where the money went" description={month.name}>
          <CategoryBarChart
            label="Where the money went"
            name="Spent"
            format={formatRupees}
            data={byCategory(all)}
          />
        </Card>
      )}
      {open && <ExpenseDialog branch={branch} {...open} onClose={() => setOpen(null)} />}
    </>
  );
}
