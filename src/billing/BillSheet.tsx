import { Fragment } from 'react';
import { Logo } from '../components/Logo';
import { studioLines } from '../data/studio';
import type { Bill, Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { billTotals } from './bill';
import { amountInWords, billStatus } from './billText';

/** The bill as the customer gets it. Printing the page prints only this. The PDF in billPdf.ts shows the
    same, so change both together. */
export function BillSheet({ lead, bill }: { lead: Lead; bill: Bill }) {
  const totals = billTotals(bill);
  const status = billStatus(lead, totals);
  return (
    <section className="bill-sheet" aria-label="Bill">
      <header>
        <Logo width={130} />
        <div className="bill-title">
          <h2>BILL</h2>
          <p>{lead.leadId}</p>
        </div>
      </header>
      <div className="bill-parties">
        <div>
          <h3>Billed to</h3>
          <p>
            <strong>{lead.customerName}</strong>
            <br />
            {lead.mobile}
            {lead.city && (
              <>
                <br />
                {lead.city}
              </>
            )}
          </p>
        </div>
        <dl className="summary-facts">
          <div>
            <dt>Issued</dt>
            <dd>{formatDate(toIsoDate(new Date()))}</dd>
          </div>
          <div>
            <dt>Branch</dt>
            <dd>{lead.branch}</dd>
          </div>
          {bill.revision > 1 && (
            <div>
              <dt>Revision</dt>
              <dd>{bill.revision}</dd>
            </div>
          )}
          <div>
            <dt>Status</dt>
            <dd>
              <span className={`badge badge-${status.tone}`}>{status.label}</span>
            </dd>
          </div>
        </dl>
      </div>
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
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {bill.items.map((item, index) => (
              <tr key={index}>
                <td>
                  <strong>{item.description || 'Service'}</strong>
                  {item.date && <span className="cell-note">{formatDate(item.date)}</span>}
                </td>
                <td className="num">{formatRupees(item.price)}</td>
                <td className="num">{item.discount > 0 ? formatRupees(item.discount) : '–'}</td>
                <td className="num">{formatRupees(item.price - item.discount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="bill-sums">
        <dl className="summary-facts">
          <div>
            <dt>Subtotal</dt>
            <dd>{formatRupees(totals.price)}</dd>
          </div>
          {totals.discount > 0 && (
            <div>
              <dt>Discount</dt>
              <dd>−{formatRupees(totals.discount)}</dd>
            </div>
          )}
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
          <div>
            <dt>Paid</dt>
            <dd>{formatRupees(totals.paid)}</dd>
          </div>
          <div className={`bill-balance badge-${status.tone}`}>
            <dt>{totals.balance < 0 ? 'To give back' : 'Balance due'}</dt>
            <dd>{formatRupees(Math.abs(totals.balance))}</dd>
          </div>
        </dl>
        <div className="bill-notes">
          <div>
            <h3>Total in words</h3>
            <p>{amountInWords(totals.total)}</p>
          </div>
          {bill.payments.length > 0 && (
            <div>
              <h3>Payments received</h3>
              <dl className="summary-facts">
                {bill.payments.map((payment, index) => (
                  <div key={index}>
                    <dt>
                      {payment.date && `${formatDate(payment.date)}, `}
                      {payment.method}
                    </dt>
                    <dd>{formatRupees(payment.amount)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
      <footer>
        <p>
          <strong>Thank you for choosing Vyuooha.</strong>
          {bill.revision > 1 && ' This bill replaces any bill given earlier.'}
        </p>
        <p>
          {studioLines(lead.branch).map((line) => (
            <Fragment key={line}>
              {line}
              <br />
            </Fragment>
          ))}
          This is a computer-generated bill and needs no signature.
        </p>
      </footer>
    </section>
  );
}
