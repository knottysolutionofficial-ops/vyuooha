import type { Bill, Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { billTotals } from './bill';

/** The bill as the customer gets it. Printing the page prints only this. */
export function BillSheet({ lead, bill }: { lead: Lead; bill: Bill }) {
  const totals = billTotals(bill);
  return (
    <section className="bill-sheet" aria-label="Bill">
      <header>
        <div>
          <h2>Vyuooha Tattoo Studio</h2>
          <p>{lead.branch}</p>
        </div>
        <div>
          <p>
            Bill <strong>{lead.leadId}</strong>
          </p>
          {bill.revision > 1 && <p>Revision {bill.revision}</p>}
        </div>
      </header>
      <p>
        <strong>{lead.customerName}</strong>
        <br />
        {lead.mobile}
      </p>
      <div className="table-scroll">
        <table className="report-table">
          <thead>
            <tr>
              <th scope="col">Service</th>
              <th scope="col" className="num">
                Price
              </th>
              <th scope="col" className="num">
                Discount
              </th>
              <th scope="col" className="num">
                Actual
              </th>
            </tr>
          </thead>
          <tbody>
            {bill.items.map((item, index) => (
              <tr key={index}>
                <td>
                  {item.description || 'Service'}
                  {item.date && <span className="cell-note">{formatDate(item.date)}</span>}
                </td>
                <td className="num">{formatRupees(item.price)}</td>
                <td className="num">{formatRupees(item.discount)}</td>
                <td className="num">{formatRupees(item.price - item.discount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="summary-facts">
        <div>
          <dt>Actual amount</dt>
          <dd>{formatRupees(totals.actual)}</dd>
        </div>
        {totals.offer > 0 && (
          <div>
            <dt>Redeem offer ({bill.offerPercent}%)</dt>
            <dd>−{formatRupees(totals.offer)}</dd>
          </div>
        )}
        <div className="bill-total">
          <dt>Total</dt>
          <dd>{formatRupees(totals.total)}</dd>
        </div>
        {bill.payments.map((payment, index) => (
          <div key={index}>
            <dt>
              Paid{payment.date && ` ${formatDate(payment.date)}`}, {payment.method}
            </dt>
            <dd>{formatRupees(payment.amount)}</dd>
          </div>
        ))}
        <div className="bill-total">
          <dt>{totals.balance < 0 ? 'To give back' : 'Balance'}</dt>
          <dd>{formatRupees(Math.abs(totals.balance))}</dd>
        </div>
      </dl>
      {bill.revision > 1 && <p className="muted">This bill replaces any bill given earlier.</p>}
    </section>
  );
}
