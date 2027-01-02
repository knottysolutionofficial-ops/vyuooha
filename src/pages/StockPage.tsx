import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { useLeads } from '../leads/LeadsContext';
import { BuyList } from '../stock/BuyList';
import { CountDialog } from '../stock/CountDialog';
import { ExpenseList } from '../stock/ExpenseList';
import { monthlyDue } from '../stock/expenses';
import { HistoryList } from '../stock/HistoryList';
import { ProductDialog } from '../stock/ProductDialog';
import { PurchaseDialog } from '../stock/PurchaseDialog';
import { PurchaseList } from '../stock/PurchaseList';
import { jobsToRecord, toBuy, type Product, type StockEntry, type StockLine } from '../stock/stock';
import { useStock } from '../stock/StockContext';
import { StockList } from '../stock/StockList';
import { TakeOutDialog } from '../stock/TakeOutDialog';
import { WorkItemsList } from '../stock/WorkItemsList';
import { useToday } from '../utils/useToday';

const VIEWS = ['products', 'buy', 'work', 'purchases', 'expenses', 'history'] as const;

type Window =
  | { name: 'product'; product?: Product }
  | { name: 'purchase'; purchase?: StockEntry; wanted?: readonly StockLine[] }
  | { name: 'take'; product?: Product }
  | { name: 'count' };

/** Everything the studio keeps and buys, for one branch. The admins buy, take out and add expenses. Only the manager
    and MD change products, correct the count and delete records. */
export function StockPage() {
  const { branch: shown, place } = useLayout();
  const branch = shown === 'All' ? 'Coimbatore' : shown;
  const book = useStock();
  const { leads } = useLeads();
  const manages = can(useSignedInUser(), 'manage');
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((item) => item === params.get('view')) ?? 'products';
  const [open, setOpen] = useState<Window | null>(null);
  const today = useToday();
  const close = () => setOpen(null);
  const empty = book.products.length === 0;

  return (
    <>
      <div className="page-title page-title-actions">
        <div>
          <h1>Inventory and expenses</h1>
          <p>{place}. What the studio has, what to buy and what it spends.</p>
        </div>
        <div className="title-buttons">
          {manages && (
            <Button className="button-secondary" onClick={() => setOpen({ name: 'product' })}>
              Add product
            </Button>
          )}
          {!empty && (
            <>
              {manages && (
                <Button className="button-secondary" onClick={() => setOpen({ name: 'count' })}>
                  Count stock
                </Button>
              )}
              <Button className="button-secondary" onClick={() => setOpen({ name: 'take' })}>
                Take out
              </Button>
              <Button onClick={() => setOpen({ name: 'purchase' })}>Record purchase</Button>
            </>
          )}
        </div>
      </div>
      <ViewTabs
        label="Stock lists"
        tabs={[
          { view: 'products', label: 'Products' },
          { view: 'buy', label: 'To buy', count: toBuy(book, branch).length, alert: true },
          { view: 'work', label: 'Work items', count: jobsToRecord(leads, book, branch).length },
          { view: 'purchases', label: 'Purchases' },
          { view: 'expenses', label: 'Expenses', count: monthlyDue(book.expenses, branch, today).length },
          { view: 'history', label: 'History' },
        ]}
        current={view}
      />
      {view === 'products' && (
        <StockList
          branch={branch}
          onEdit={(product) => setOpen({ name: 'product', product })}
          onTake={(product) => setOpen({ name: 'take', product })}
          onHistory={({ id }) => setParams({ view: 'history', product: id })}
        />
      )}
      {view === 'buy' && <BuyList branch={branch} onBuy={(wanted) => setOpen({ name: 'purchase', wanted })} />}
      {view === 'work' && <WorkItemsList branch={branch} />}
      {view === 'purchases' && (
        <PurchaseList branch={branch} onEdit={(purchase) => setOpen({ name: 'purchase', purchase })} />
      )}
      {view === 'expenses' && <ExpenseList branch={branch} />}
      {view === 'history' && <HistoryList branch={branch} />}

      {open?.name === 'product' && (
        <ProductDialog {...(open.product ? { product: open.product } : {})} branch={branch} onClose={close} />
      )}
      {open?.name === 'purchase' && (
        <PurchaseDialog
          branch={branch}
          {...(open.purchase ? { purchase: open.purchase } : {})}
          {...(open.wanted ? { wanted: open.wanted } : {})}
          onClose={close}
        />
      )}
      {open?.name === 'take' && (
        <TakeOutDialog branch={branch} {...(open.product ? { product: open.product } : {})} onClose={close} />
      )}
      {open?.name === 'count' && <CountDialog branch={branch} onClose={close} />}
    </>
  );
}
