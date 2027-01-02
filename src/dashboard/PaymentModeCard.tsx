import { useState } from 'react';
import { Link } from 'react-router-dom';
import { byMethod, paymentsIn } from '../billing/ledger';
import { ModeDonut } from './ModeDonut';
import { Card } from '../components/Card';
import { SelectField } from '../components/SelectField';
import { PeriodPicker } from '../reports/PeriodPicker';
import { thisMonth } from '../reports/report';
import { PAYMENT_METHODS, type IsoDate, type Lead } from '../types/lead';
import { formatRupees } from '../utils/money';

interface PaymentModeCardProps {
  leads: readonly Lead[];
  today: IsoDate;
}

/** How much came in by cash, UPI, card and bank transfer, for any days. */
export function PaymentModeCard({ leads, today }: PaymentModeCardProps) {
  const [mode, setMode] = useState('');
  const [period, setPeriod] = useState(() => thisMonth(today));

  const lines = paymentsIn(leads, period).filter(({ payment }) => !mode || payment.method === mode);
  const modes = byMethod(lines).filter(({ method }) => !mode || method === mode);
  const total = modes.reduce((sum, { amount }) => sum + amount, 0);

  return (
    <Card
      title="Money received by mode of payment"
      description={`${lines.length} ${lines.length === 1 ? 'payment' : 'payments'}`}
    >
      <div className="period-picker">
        <SelectField
          label="Mode of payment"
          options={PAYMENT_METHODS}
          placeholder="All modes"
          value={mode}
          onChange={(event) => setMode(event.target.value)}
        />
        <PeriodPicker period={period} today={today} onChange={setPeriod} />
      </div>
      <div className="mode-figures">
        {!mode && <ModeDonut modes={modes} />}
        <dl className="stats report-stats payment-modes">
          {!mode && (
            <div className="stat">
              <dt>Total received</dt>
              <dd className="stat-value">{formatRupees(total)}</dd>
            </div>
          )}
          {modes.map(({ method, amount }) => (
            <div key={method} className="stat">
              <dt>{method}</dt>
              <dd className="stat-value">{formatRupees(amount)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Link to={`/billing?view=payments&from=${period.from}&to=${period.to}`}>
        See all payments for these days
      </Link>
    </Card>
  );
}
