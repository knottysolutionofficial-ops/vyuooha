import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { RowMenu } from '../components/RowMenu';
import { useLayout } from '../layout/AppLayout';
import { CountDialog } from '../stock/CountDialog';
import { HistoryList } from '../stock/HistoryList';
import { ProductDialog } from '../stock/ProductDialog';
import { PurchaseDialog } from '../stock/PurchaseDialog';
import type { Product } from '../stock/stock';
import { useStock } from '../stock/StockContext';
import { StockList } from '../stock/StockList';
import { TakeOutDialog } from '../stock/TakeOutDialog';
import { WorkItemsList } from '../stock/WorkItemsList';

type Window =
  | { name: 'product'; product?: Product }
  | { name: 'purchase' }
  | { name: 'take'; product?: Product }
  | { name: 'count' };

/** Everything the studio keeps, for one branch. The admins add items, buy and take out. Only the
    manager and MD change items, correct the count and delete records. */
export function StockPage() {
  const { branch: shown } = useLayout();
  const branch = shown === 'All' ? 'Coimbatore' : shown;
  const book = useStock();
  const manages = can(useSignedInUser(), 'manage');
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<Window | null>(null);
  const close = () => setOpen(null);
  const empty = book.products.length === 0;
  const view = params.get('view');

  // These lists were on this page before. Saved notifications still lead here
  if (view === 'buy' || view === 'purchases' || view === 'expenses') {
    return <Navigate to={view === 'purchases' ? '/purchases' : `/purchases?view=${view}`} replace />;
  }

  return (
    <>
      <div className="page-title page-title-actions">
        <div>
          <h1>Inventory</h1>
        </div>
        <div className="title-buttons">
          {!empty && (
            <>
              <Button className="button-secondary" onClick={() => setOpen({ name: 'purchase' })}>
                New purchase
              </Button>
              {!manages && (
                <Button className="button-secondary" onClick={() => setOpen({ name: 'take' })}>
                  Take out
                </Button>
              )}
            </>
          )}
          <Button onClick={() => setOpen({ name: 'product' })}>+ Add item</Button>
          {manages && !empty && (
            <RowMenu label="More for the inventory" title="Count stock or take out">
              {(closeMenu) => (
                <>
                  {(
                    [
                      ['count', 'Count stock'],
                      ['take', 'Take out'],
                    ] as const
                  ).map(([name, label]) => (
                    <button
                      key={name}
                      type="button"
                      className="row-action"
                      onClick={() => {
                        closeMenu();
                        setOpen(name === 'count' ? { name: 'count' } : { name: 'take' });
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </>
              )}
            </RowMenu>
          )}
        </div>
      </div>
      {view === 'work' ? (
        <WorkItemsList branch={branch} />
      ) : view === 'history' ? (
        <HistoryList branch={branch} />
      ) : (
        <StockList
          branch={branch}
          onEdit={(product) => setOpen({ name: 'product', product })}
          onTake={(product) => setOpen({ name: 'take', product })}
          onHistory={({ id }) => setParams({ view: 'history', product: id })}
        />
      )}

      {open?.name === 'product' && (
        <ProductDialog {...(open.product ? { product: open.product } : {})} branch={branch} onClose={close} />
      )}
      {open?.name === 'purchase' && <PurchaseDialog branch={branch} onClose={close} />}
      {open?.name === 'take' && (
        <TakeOutDialog branch={branch} {...(open.product ? { product: open.product } : {})} onClose={close} />
      )}
      {open?.name === 'count' && <CountDialog branch={branch} onClose={close} />}
    </>
  );
}
