import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { withoutPages } from '../components/Paged';
import { SelectField } from '../components/SelectField';
import { LeadLink } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { useNotify } from '../layout/NoticeContext';
import { MonthPicker } from '../performance/MonthPicker';
import { recentMonths } from '../performance/performance';
import type { Branch } from '../types/lead';
import { formatDate } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { countText, fullName, movementsIn, type Movement, type Product } from './stock';
import { useStock } from './StockContext';

const KINDS = [
  'Bought', 'Used for work', 'Aftercare kit', 'Used in the studio', 'Damaged, lost or expired', 'Count corrected',
  'Sent or received',
] as const;

function kindOf({ entry, line }: Movement): (typeof KINDS)[number] {
  if (entry.kind === 'Work') return line.kit ? 'Aftercare kit' : 'Used for work';
  if (entry.kind === 'Purchase') return 'Bought';
  if (entry.kind === 'Taken') return 'Used in the studio';
  if (entry.kind === 'Damaged') return 'Damaged, lost or expired';
  return entry.kind === 'Count' ? 'Count corrected' : 'Sent or received';
}

/** Every change of the stock: what, how many, why and by whom. */
export function HistoryList({ branch }: { branch: Branch }) {
  const { products, entries, deleteEntry } = useStock();
  const { leads } = useLeads();
  const manages = can(useSignedInUser(), 'manage');
  const notify = useNotify();
  const [params, setParams] = useSearchParams();
  const months = recentMonths(useToday(), 12);
  const [chosen, setChosen] = useState('');
  const [kind, setKind] = useState('');
  const month = months.find(({ key }) => key === chosen) ?? months.at(-1);
  if (!month) return null;

  const asked = products.find(({ id }) => id === params.get('product'));
  const chooseProduct = (name: string) => {
    const next = withoutPages(params);
    const product = products.find((item) => fullName(item) === name);
    if (product) next.set('product', product.id);
    else next.delete('product');
    setParams(next, { replace: true });
  };
  type Row = Movement & { product: Product };
  const rows = movementsIn(entries, branch).flatMap((movement): Row[] => {
    const product = products.find(({ id }) => id === movement.line.productId);
    return product &&
      movement.entry.date.startsWith(month.key) &&
      (!asked || product === asked) &&
      (!kind || kindOf(movement) === kind)
      ? [{ ...movement, product }]
      : [];
  });
  const sum = (sign: 1 | -1) => Math.abs(rows.reduce((total, { quantity }) => total + (quantity * sign > 0 ? quantity : 0), 0));

  const columns: readonly Column<Row>[] = [
    { header: 'Date', render: ({ entry }) => formatDate(entry.date) },
    { header: 'Product', render: ({ product }) => <strong>{fullName(product)}</strong> },
    {
      header: 'Change',
      render: ({ quantity, product }) => (
        <span className={quantity < 0 ? 'stock-out' : 'stock-in'}>
          {quantity < 0 ? '−' : '+'}
          {countText(Math.abs(quantity), product.unit)}
        </span>
      ),
    },
    {
      header: 'Why',
      render: (row) => {
        const { entry, quantity } = row;
        const lead = leads.find(({ leadId }) => leadId === entry.leadId);
        return (
          <div>
            {kindOf(row) === 'Sent or received'
              ? quantity < 0
                ? `Sent to ${entry.toBranch}`
                : `Received from ${entry.branch}`
              : kindOf(row)}
            <span className="cell-note">
              {lead && (
                <LeadLink lead={lead} page="view">
                  {lead.customerName}
                </LeadLink>
              )}
              {[entry.supplier, entry.person, entry.note].filter(Boolean).map((text, index) => (
                <span key={text}>
                  {(lead || index > 0) && ', '}
                  {text}
                </span>
              ))}
            </span>
          </div>
        );
      },
    },
    { header: 'Saved by', render: ({ entry }) => entry.by },
    ...(manages
      ? [
          {
            header: 'Action',
            render: ({ entry, product }: Row) => (
              <button
                type="button"
                className="text-button"
                aria-label={`Delete this record of ${fullName(product)}, ${formatDate(entry.date)}`}
                onClick={() =>
                  notify(
                    entry.lines.length > 1
                      ? `Record deleted, with all its ${entry.lines.length} products.`
                      : 'Record deleted. The stock is as before it.',
                    deleteEntry(entry.id),
                  )
                }
              >
                Delete
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <Card
      title="History"
      description={asked ? `${countText(sum(1), asked.unit)} in, ${countText(sum(-1), asked.unit)} out` : `${rows.length} changes`}
    >
      <div className="staff-filters">
        <MonthPicker months={months} month={month} onChange={setChosen} />
        <SelectField
          label="Product"
          placeholder="All products"
          options={products.map(fullName).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))}
          value={asked ? fullName(asked) : ''}
          onChange={(event) => chooseProduct(event.target.value)}
        />
        <SelectField
          label="Why"
          placeholder="Everything"
          options={KINDS}
          value={kind}
          onChange={(event) => setKind(event.target.value)}
        />
      </div>
      <DataTable
        label="Stock history"
        columns={columns}
        rows={rows}
        rowKey={({ entry, line }) => `${entry.id} ${entry.lines.indexOf(line)}`}
        emptyMessage={`Nothing changed in ${month.name}.`}
      />
    </Card>
  );
}
