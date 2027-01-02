import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { ViewTabs } from '../components/ViewTabs';
import { useLayout } from '../layout/AppLayout';
import { BuyList } from '../stock/BuyList';
import { ExpenseList } from '../stock/ExpenseList';
import { monthlyDue } from '../stock/expenses';
import { PurchaseDialog } from '../stock/PurchaseDialog';
import { PurchaseList } from '../stock/PurchaseList';
import { toBuy, type StockEntry, type StockLine } from '../stock/stock';
import { useStock } from '../stock/StockContext';
import { useToday } from '../utils/useToday';

const VIEWS = ['purchases', 'buy', 'expenses'] as const;

/** What a branch bought, what it should buy and what else it spends. */
export function PurchasesPage() {
  const { branch: shown } = useLayout();
  const branch = shown === 'All' ? 'Coimbatore' : shown;
  const book = useStock();
  const [params] = useSearchParams();
  const view = VIEWS.find((item) => item === params.get('view')) ?? 'purchases';
  const [open, setOpen] = useState<{ purchase?: StockEntry; wanted?: readonly StockLine[] } | null>(null);

  return (
    <>
      <div className="page-title page-title-actions">
        <div>
          <h1>Purchases</h1>
        </div>
        {book.products.length > 0 && (
          <div className="title-buttons">
            <Button onClick={() => setOpen({})}>+ New purchase</Button>
          </div>
        )}
      </div>
      <ViewTabs
        label="Purchase lists"
        tabs={[
          { view: 'purchases', label: 'All purchases' },
          { view: 'buy', label: 'To buy', count: toBuy(book, branch).length, alert: true },
          { view: 'expenses', label: 'Expenses', count: monthlyDue(book.expenses, branch, useToday()).length },
        ]}
        current={view}
      />
      {view === 'purchases' && <PurchaseList branch={branch} onEdit={(purchase) => setOpen({ purchase })} />}
      {view === 'buy' && <BuyList branch={branch} onBuy={(wanted) => setOpen({ wanted })} />}
      {view === 'expenses' && <ExpenseList branch={branch} />}
      {open && <PurchaseDialog branch={branch} {...open} onClose={() => setOpen(null)} />}
    </>
  );
}
