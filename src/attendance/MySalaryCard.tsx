import { Link } from 'react-router-dom';
import { useSignedInUser } from '../auth/AuthContext';
import { Card } from '../components/Card';
import { formatRupees, signedRupees } from '../utils/money';
import { useToday } from '../utils/useToday';
import { useAttendance } from './AttendanceContext';
import { formatMinutes, monthDays, openDay, payFor, totalsOf } from './attendance';
import { PayslipButton } from './PayslipButton';
import { monthName } from './payslipPdf';

/** On the dashboard: what the signed-in person has earned this month, and their latest payslip. Nothing
    when the manager hides salaries or has not set one. */
export function MySalaryCard() {
  const me = useSignedInUser();
  const book = useAttendance();
  const today = useToday();
  const month = today.slice(0, 7);
  const totals = totalsOf(monthDays(month, today, me, book), openDay(book.days, me.userId, new Date()));
  const terms = book.terms.find(({ userId }) => userId === me.userId);
  const pay = book.rules.staffSeeSalary ? payFor(month, totals, terms, book.rules) : null;
  const latest = book.payslips
    .filter(({ userId }) => userId === me.userId)
    .sort((a, b) => b.month.localeCompare(a.month))[0];
  if (!pay && !latest) return null;

  const facts = pay
    ? [
        ['Earned so far', formatRupees(pay.payable)],
        ['Salary a month', formatRupees(pay.salary)],
        ['Hours worked', formatMinutes(totals.worked)],
        ['Cut for leave', signedRupees(0 - pay.leaveCut)],
        ['Cut for hours short', signedRupees(0 - pay.shortCut)],
        ['Cut for late', signedRupees(0 - pay.lateCut)],
        ['Extra earned', formatRupees(pay.weekOffPay + pay.overtimePay)],
      ]
    : [];

  return (
    <Card title={`My salary, ${monthName(month)}`} description="By the hours worked. Today counts after logout">
      <dl className="facts">
        {facts.map(([label, value], index) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{index === 0 ? <strong>{value}</strong> : value}</dd>
          </div>
        ))}
        {latest && (
          <div>
            <dt>Latest payslip</dt>
            <dd>
              {monthName(latest.month)}, {formatRupees(latest.pay.payable)}
            </dd>
          </div>
        )}
      </dl>
      <div className="row-actions card-button">
        {latest && <PayslipButton slip={latest} />}
        <Link to="/my-attendance" className="button button-secondary button-small">
          See every day
        </Link>
      </div>
    </Card>
  );
}
