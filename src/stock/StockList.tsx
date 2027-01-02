import { useState } from 'react';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { Filters } from '../components/Filters';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { BRANCHES, type Branch } from '../types/lead';
import { formatRupees } from '../utils/money';
import { StockBar } from './StockBar';
import { ProductPicture } from './ProductPicture';
import { STARTER_KIT, STARTER_PRODUCTS } from './starterList';
import {
  countText, fullName, lastPurchase, statusOf, stockIn, toBuy, USED_BY, valueOf, type Product, type StockStatus,
} from './stock';
import { useStock } from './StockContext';

const TONES: Record<StockStatus, string> = {
  'In stock': 'good', Low: 'warm', 'Out of stock': 'bad', 'Not counted': 'neutral',
};
const HIDDEN = 'Not in use';

export function StockBadge({ status }: { status: StockStatus }) {
  return <span className={`badge badge-${TONES[status]}`}>{status}</span>;
}

interface StockListProps {
  branch: Branch;
  onEdit: (product: Product) => void;
  onTake: (product: Product) => void;
  onHistory: (product: Product) => void;
}

/** Every product with its photo and how many the branch has. */
export function StockList({ branch, onEdit, onTake, onHistory }: StockListProps) {
  const book = useStock();
  const { products, entries } = book;
  const me = useSignedInUser();
  const notify = useNotify();
  const manages = can(me, 'manage');
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [usedBy, setUsedBy] = useState('');
  const [show, setShow] = useState('');

  const stock = stockIn(entries, branch);
  const other = BRANCHES.find((item) => item !== branch) ?? branch;
  const otherStock = stockIn(entries, other);
  const active = products.filter((item) => item.active);
  const statusFor = (product: Product) => statusOf(product, stock.get(product.id));
  /** Groups stand in the order they were first added, so the needles stay on top */
  const groups = [...new Set(products.map(({ category }) => category))];
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = products
    .filter((product) => {
      const text = `${fullName(product)} ${product.category}`.toLowerCase();
      return (
        words.every((word) => text.includes(word)) &&
        (!group || product.category === group) &&
        (!usedBy || product.usedBy === usedBy) &&
        (show === HIDDEN ? !product.active : product.active && (!show || statusFor(product) === show))
      );
    })
    .sort(
      (a, b) =>
        groups.indexOf(a.category) - groups.indexOf(b.category) ||
        fullName(a).localeCompare(fullName(b), 'en', { numeric: true }),
    );

  if (products.length === 0) {
    return (
      <Card title="Start the stock">
        <p>
          {manages
            ? `Add the studio’s own list of ${STARTER_PRODUCTS.length} products in one step, then change, add or delete anything you like. Or add your products one by one with Add product.`
            : 'The manager or MD adds the products first.'}
        </p>
        {manages && (
          <div className="card-button">
            <Button
              onClick={() =>
                notify(
                  `${STARTER_PRODUCTS.length} products added. Next, press Count stock.`,
                  book.saveProducts(STARTER_PRODUCTS, { Tattoo: STARTER_KIT }),
                )
              }
            >
              Add the studio’s list
            </Button>
          </div>
        )}
      </Card>
    );
  }

  const columns: readonly Column<Product>[] = [
    {
      header: 'Product',
      render: (product) => (
        <div className="product-cell">
          <ProductPicture product={product} />
          <div>
            <button
              type="button"
              className="text-button staff-name"
              aria-label={`History of ${fullName(product)}`}
              onClick={() => onHistory(product)}
            >
              {fullName(product)}
            </button>
            <span className="cell-note">
              {product.category}
              {product.reusable && ', used again'}
            </span>
          </div>
        </div>
      ),
    },
    {
      header: 'In stock',
      render: (product) => {
        const have = stock.get(product.id);
        const there = otherStock.get(product.id);
        return (
          <div>
            {have === undefined ? '–' : <strong>{countText(have, product.unit)}</strong>}
            {have !== undefined && <StockBar have={have} lowAt={product.lowAt} />}
            {have !== undefined && have < 0 && <span className="cell-note late">More used than counted. Count again</span>}
            {manages && there !== undefined && <span className="cell-note">{other}: {countText(there, product.unit)}</span>}
          </div>
        );
      },
    },
    { header: 'Status', render: (product) => <StockBadge status={statusFor(product)} /> },
    { header: 'Warn at', render: ({ lowAt, unit }) => countText(lowAt, unit) },
    ...(manages
      ? [
          {
            header: 'Last price',
            render: ({ id, unit }: Product) => {
              const last = lastPurchase(entries, id);
              return last ? `${formatRupees(Math.round(last.price * 100) / 100)} a ${unit}` : <span className="muted">Not bought yet</span>;
            },
          },
        ]
      : []),
    {
      header: 'Action',
      render: (product) => (
        <div className="lead-buttons">
          {product.active && (
            <Button
              className="button-secondary button-small"
              aria-label={`Take out ${fullName(product)}`}
              onClick={() => onTake(product)}
            >
              Take out
            </Button>
          )}
          {manages && (
            <Button
              className="button-secondary button-small"
              aria-label={`Edit ${fullName(product)}`}
              onClick={() => onEdit(product)}
            >
              Edit
            </Button>
          )}
        </div>
      ),
    },
  ];

  const count = (status: StockStatus) => active.filter((product) => statusFor(product) === status).length;
  const filtered = Boolean(search || group || usedBy || show);
  return (
    <>
      <dl className="stats report-stats">
        {[
          ['Products', active.length],
          ['To buy soon', toBuy(book, branch).length],
          ['Not counted yet', count('Not counted')],
          ...(manages
            ? [['Value of the stock', formatRupees(valueOf(entries, active.map(({ id }) => ({ productId: id, quantity: stock.get(id) ?? 0 }))))] as const]
            : []),
        ].map(([label, value]) => (
          <div key={label} className="stat">
            <dt>{label}</dt>
            <dd className="stat-value">{value}</dd>
          </div>
        ))}
      </dl>
      <Card title="Products" description={`${rows.length} shown`}>
        <Filters
          active={[group, usedBy, show].filter(Boolean).length}
          search={
            <TextField label="Search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
          }
        >
          <SelectField
            label="Group"
            placeholder="All groups"
            options={groups}
            value={group}
            onChange={(event) => setGroup(event.target.value)}
          />
          <SelectField
            label="Used for"
            placeholder="Everyone"
            options={USED_BY}
            value={usedBy}
            onChange={(event) => setUsedBy(event.target.value)}
          />
          <SelectField
            label="Status"
            placeholder="All in use"
            options={[...Object.keys(TONES), ...(manages ? [HIDDEN] : [])]}
            value={show}
            onChange={(event) => setShow(event.target.value)}
          />
        </Filters>
        {filtered && (
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setSearch('');
              setGroup('');
              setUsedBy('');
              setShow('');
            }}
          >
            Clear filters
          </button>
        )}
        <DataTable
          label="Products"
          columns={columns}
          rows={rows}
          rowKey={({ id }) => id}
          emptyMessage="No products match."
        />
      </Card>
    </>
  );
}
