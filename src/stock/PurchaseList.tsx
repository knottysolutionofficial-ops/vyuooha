import { useState } from 'react';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { SelectField } from '../components/SelectField';
import { useNotify } from '../layout/NoticeContext';
import { MonthPicker } from '../performance/MonthPicker';
import { recentMonths } from '../performance/performance';
import type { Branch } from '../types/lead';
import { formatDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';
import { costOf, countText, fullName, tidy, type StockEntry } from './stock';
import { useStock } from './StockContext';

interface PurchaseListProps {
  branch: Branch;
  onEdit: (purchase: StockEntry) => void;
}

/** What was bought in a month, from whom and for how much. */
export function PurchaseList({ branch, onEdit }: PurchaseListProps) {
  const { products, entries, deleteEntry } = useStock();
  const me = useSignedInUser();
  const notify = useNotify();
  const months = recentMonths(useToday(), 12);
  const [chosen, setChosen] = useState('');
  const [supplier, setSupplier] = useState('');
  const [paid, setPaid] = useState('');
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  const all = entries.filter((entry) => entry.kind === 'Purchase' && entry.branch === branch);
  const rows = all
    .filter(
      (entry) =>
        entry.date.startsWith(month.key) &&
        (!supplier || entry.supplier === supplier) &&
        (!paid || (paid === 'Paid') === Boolean(entry.method)),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
  const sum = (items: readonly StockEntry[]) => formatRupees(tidy(items.reduce((total, item) => total + costOf(item), 0)));

  const columns: readonly Column<StockEntry>[] = [
    { header: 'Date', render: ({ date }) => formatDate(date) },
    {
      header: 'Bought from',
      render: ({ supplier: shop, billNo, note }) => (
        <div>
          <strong>{shop}</strong>
          {billNo && <span className="cell-note">Bill {billNo}</span>}
          {note && <span className="cell-note">{note}</span>}
        </div>
      ),
    },
    {
      header: 'Products',
      render: ({ lines }) => (
        <ul className="plain-list">
          {lines.map(({ productId, quantity, cost }, index) => {
            const product = products.find(({ id }) => id === productId);
            return product ? (
              <li key={index}>
                {fullName(product)}: {countText(quantity, product.unit)}
                {cost !== undefined && <span className="muted">, {formatRupees(cost)}</span>}
              </li>
            ) : null;
          })}
        </ul>
      ),
    },
    { header: 'Total', render: (entry) => <strong>{formatRupees(costOf(entry))}</strong> },
    {
      header: 'Paid by',
      render: ({ method }) => method || <span className="badge badge-warm">Not paid yet</span>,
    },
    { header: 'Saved by', render: ({ by }) => by },
    ...(can(me, 'manage')
      ? [
          {
            header: 'Action',
            render: (entry: StockEntry) => (
              <div className="lead-buttons">
                <Button
                  className="button-secondary button-small"
                  aria-label={`Edit purchase from ${entry.supplier}, ${formatDate(entry.date)}`}
                  onClick={() => onEdit(entry)}
                >
                  Edit
                </Button>
                <button
                  type="button"
                  className="text-button"
                  aria-label={`Delete purchase from ${entry.supplier}, ${formatDate(entry.date)}`}
                  onClick={() =>
                    notify('Purchase deleted. Its products are taken off the stock again.', deleteEntry(entry.id))
                  }
                >
                  Delete
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <Card title="Purchases" description={`${rows.length} in ${month.name}`}>
      <div className="staff-filters">
        <MonthPicker months={months} month={month} onChange={setChosen} />
        <SelectField
          label="Bought from"
          placeholder="Everyone"
          options={[...new Set(all.flatMap((entry) => entry.supplier || []))].sort()}
          value={supplier}
          onChange={(event) => setSupplier(event.target.value)}
        />
        <SelectField
          label="Payment"
          placeholder="All"
          options={['Paid', 'Not paid yet']}
          value={paid}
          onChange={(event) => setPaid(event.target.value)}
        />
      </div>
      <dl className="stats report-stats">
        <div className="stat">
          <dt>Total bought</dt>
          <dd className="stat-value">{sum(rows)}</dd>
        </div>
        <div className="stat">
          <dt>Not paid yet</dt>
          <dd className="stat-value">{sum(rows.filter(({ method }) => !method))}</dd>
        </div>
      </dl>
      <DataTable
        label="Purchases"
        columns={columns}
        rows={rows}
        rowKey={({ id }) => id}
        emptyMessage={`No purchases in ${month.name}.`}
      />
    </Card>
  );
}
