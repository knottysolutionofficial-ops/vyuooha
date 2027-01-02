import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { RowMenu } from '../components/RowMenu';
import { ViewTabs } from '../components/ViewTabs';
import { useNotify } from '../layout/NoticeContext';
import { BRANCHES, type Branch } from '../types/lead';
import { formatRupees } from '../utils/money';
import { StockBar } from './StockBar';
import { ProductPicture } from './ProductPicture';
import { STARTER_KIT, STARTER_PRODUCTS } from './starterList';
import {
  countText, fullName, lastPurchase, skuOf, statusOf, stockIn, tidy, toBuy, valueOf, type Product, type StockStatus,
} from './stock';
import { useStock } from './StockContext';

const TONES: Record<StockStatus, string> = {
  'In stock': 'good', 'Low soon': 'warm', Reorder: 'bad', 'Out of stock': 'bad', 'Not counted': 'neutral',
};

export function StockBadge({ status }: { status: StockStatus }) {
  return <span className={`badge badge-${TONES[status]}`}>{status}</span>;
}

interface StockListProps {
  branch: Branch;
  onEdit: (product: Product) => void;
  onTake: (product: Product) => void;
  onHistory: (product: Product) => void;
}

/** Every item with its supplier, cost and how many the branch has. */
export function StockList({ branch, onEdit, onTake, onHistory }: StockListProps) {
  const book = useStock();
  const { products, entries } = book;
  const me = useSignedInUser();
  const notify = useNotify();
  const manages = can(me, 'manage');
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');

  const stock = stockIn(entries, branch);
  const other = BRANCHES.find((item) => item !== branch) ?? branch;
  const otherStock = stockIn(entries, other);
  const active = products.filter((item) => item.active);
  const low = new Set(toBuy(book, branch).map(({ id }) => id));
  const uncounted = active.filter(({ id }) => !stock.has(id));
  const hidden = products.filter((item) => !item.active);
  /** Groups stand in the order they were first added, so the needles stay on top */
  const groups = [...new Set(products.map(({ category }) => category))];
  const tabs = [
    { view: 'all', label: 'All items', count: active.length, items: active },
    ...[...new Set(active.map(({ category }) => category))].map((category) => ({
      view: `group:${category}`,
      label: category,
      items: active.filter((item) => item.category === category),
    })),
    { view: 'low', label: 'Low stock', count: low.size, items: active.filter(({ id }) => low.has(id)) },
    ...(uncounted.length > 0 && uncounted.length < active.length
      ? [{ view: 'uncounted', label: 'Not counted', count: uncounted.length, items: uncounted }]
      : []),
    ...(manages && hidden.length > 0
      ? [{ view: 'hidden', label: 'Not in use', count: hidden.length, items: hidden }]
      : []),
  ];
  const tab = tabs.find(({ view }) => view === params.get('show')) ?? tabs[0];
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = (tab?.items ?? [])
    .filter((product) => {
      const text = `${fullName(product)} ${skuOf(product)} ${product.category}`.toLowerCase();
      return words.every((word) => text.includes(word));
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
            ? `Add the studio’s own list of ${STARTER_PRODUCTS.length} products in one step, then change, add or delete anything you like. Or add your products one by one with Add item.`
            : 'Add your products one by one with Add item, or ask the manager or MD to add the studio’s own list in one step.'}
        </p>
        {manages && (
          <div className="card-button">
            <Button
              onClick={() =>
                notify(
                  `${STARTER_PRODUCTS.length} products added. Next, press the three dots, then Count stock.`,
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
      header: 'Item',
      render: (product) => (
        <div className="product-cell">
          {product.image && <ProductPicture product={product} size={36} />}
          <div>
            <button
              type="button"
              className="item-name"
              aria-label={`History of ${fullName(product)}`}
              onClick={() => onHistory(product)}
            >
              {fullName(product)}
            </button>
            <span className="cell-note">SKU {skuOf(product)}</span>
          </div>
        </div>
      ),
    },
    { header: 'Category', render: ({ category }) => category },
    {
      header: 'Supplier',
      render: ({ id }) => lastPurchase(entries, id)?.entry.supplier || <span className="muted">–</span>,
    },
    {
      header: 'Stock',
      render: (product) => {
        const have = stock.get(product.id);
        const there = otherStock.get(product.id);
        return (
          <div>
            {have === undefined ? <span className="muted">–</span> : countText(have, product.unit)}
            {have !== undefined && have < 0 && <span className="cell-note late">More used than counted. Count again</span>}
            {manages && there !== undefined && <span className="cell-note">{other}: {countText(there, product.unit)}</span>}
          </div>
        );
      },
    },
    { header: 'Level', render: ({ id, lowAt }) => <StockBar have={stock.get(id) ?? 0} lowAt={lowAt} /> },
    ...(manages
      ? [
          {
            header: 'Unit cost',
            render: ({ id }: Product) => {
              const last = lastPurchase(entries, id);
              return last ? <strong>{formatRupees(tidy(last.price))}</strong> : <span className="muted">–</span>;
            },
          },
        ]
      : []),
    { header: 'Status', render: (product) => <StockBadge status={statusOf(product, stock.get(product.id))} /> },
    {
      header: 'Action',
      render: (product) =>
        (product.active || manages) && (
          <RowMenu label={`More for ${fullName(product)}`} title="Take out, edit or history">
            {(close) => (
              <>
                {[
                  ...(product.active ? [{ label: 'Take out', name: 'Take out', run: onTake }] : []),
                  ...(manages ? [{ label: 'Edit', name: 'Edit', run: onEdit }] : []),
                  { label: 'History', name: 'See history of', run: onHistory },
                ].map(({ label, name, run }) => (
                  <button
                    key={label}
                    type="button"
                    className="row-action"
                    aria-label={`${name} ${fullName(product)}`}
                    onClick={() => {
                      close();
                      run(product);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}
          </RowMenu>
        ),
    },
  ];

  return (
    <>
      <div className="tabs-row">
        <ViewTabs label="Item groups" param="show" tabs={tabs} current={tab?.view ?? 'all'} />
        <input
          type="search"
          className="small-search"
          aria-label="Search items"
          placeholder="Search items"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <div className="table-card">
        <DataTable
          label="Items"
          className="inventory-table"
          columns={columns}
          rows={rows}
          rowKey={({ id }) => id}
          emptyMessage={tab?.view === 'low' && !search ? 'Nothing is running low.' : 'No items match.'}
        />
      </div>
      {manages && (
        <p className="muted">
          Value of the stock in {branch}:{' '}
          <strong>
            {formatRupees(valueOf(entries, active.map(({ id }) => ({ productId: id, quantity: stock.get(id) ?? 0 }))))}
          </strong>
          , at the last prices paid.
        </p>
      )}
    </>
  );
}
