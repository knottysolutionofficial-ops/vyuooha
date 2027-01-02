import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import type { Branch } from '../types/lead';
import { formatDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';
import { ProductPicture } from './ProductPicture';
import {
  countText, fullName, howManyToBuy, lastPurchase, statusOf, stockIn, tidy, toBuy, usedLately, type StockLine,
} from './stock';
import { useStock } from './StockContext';
import { StockBadge } from './StockList';

interface BuyListProps {
  branch: Branch;
  onBuy: (lines: readonly StockLine[]) => void;
}

/** What is low or gone, how many to buy, and where it was bought last. */
export function BuyList({ branch, onBuy }: BuyListProps) {
  const book = useStock();
  const today = useToday();
  const stock = stockIn(book.entries, branch);
  const rows = toBuy(book, branch).map((product) => {
    const have = stock.get(product.id) ?? 0;
    const used = usedLately(book.entries, branch, product.id, today);
    return { product, have, used, buy: howManyToBuy(product, have, used), last: lastPurchase(book.entries, product.id) };
  });
  type Row = (typeof rows)[number];
  const cost = rows.reduce((sum, { buy, last }) => sum + buy * (last?.price ?? 0), 0);
  const message = [`To buy for ${branch}:`, ...rows.map(({ product, buy }) => `${fullName(product)}: ${countText(buy, product.unit)}`)].join('\n');

  const columns: readonly Column<Row>[] = [
    {
      header: 'Product',
      render: ({ product }) => (
        <div className="product-cell">
          <ProductPicture product={product} />
          <strong>{fullName(product)}</strong>
        </div>
      ),
    },
    {
      header: 'In stock',
      render: ({ product, have }) => (
        <div className="badges">
          {countText(have, product.unit)} <StockBadge status={statusOf(product, have)} />
        </div>
      ),
    },
    { header: 'Used in 30 days', render: ({ product, used }) => countText(used, product.unit) },
    { header: 'Buy about', render: ({ product, buy }) => <strong>{countText(buy, product.unit)}</strong> },
    {
      header: 'Bought last',
      render: ({ product, last }) =>
        last ? (
          <div>
            {last.entry.supplier}
            <span className="cell-note">
              {formatDate(last.entry.date)}, {formatRupees(tidy(last.price))} a {product.unit}
            </span>
          </div>
        ) : (
          <span className="muted">Not bought yet</span>
        ),
    },
  ];

  return (
    <Card title="To buy" description={cost > 0 ? `About ${formatRupees(Math.round(cost))} at the last prices` : undefined}>
      {rows.length > 0 && (
        <div className="backup-actions">
          <Button
            onClick={() =>
              onBuy(
                rows.map(({ product, buy, last }) => ({
                  productId: product.id,
                  quantity: buy,
                  ...(last ? { cost: tidy(buy * last.price) } : {}),
                })),
              )
            }
          >
            Record this purchase
          </Button>
          <a
            className="button button-secondary"
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
          >
            Send list on WhatsApp
          </a>
        </div>
      )}
      <DataTable
        label="To buy"
        columns={columns}
        rows={rows}
        rowKey={({ product }) => product.id}
        emptyMessage="Nothing to buy now. Products come here by themselves when they get low."
      />
    </Card>
  );
}
