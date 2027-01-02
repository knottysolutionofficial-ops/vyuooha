import { Link } from 'react-router-dom';
import { Card } from '../components/Card';
import { SourceLogo } from '../components/SourceLogo';
import { StatusBadge } from '../components/StatusBadge';
import { CustomerCell, serviceText } from '../leads/LeadCells';
import { artistOf, isBooked } from '../leads/workflow';
import { StockBar } from '../stock/StockBar';
import { countText, fullName, stockIn, toBuy } from '../stock/stock';
import { useStock } from '../stock/StockContext';
import { BRANCHES, type BranchFilter, type IsoDate, type Lead } from '../types/lead';
import { formatDate, formatTime } from '../utils/dates';

const SHOWN = 5;

/** Who comes today, the earliest first. */
export function TodayAppointments({ leads, today }: { leads: readonly Lead[]; today: IsoDate }) {
  const booked = leads
    .filter((lead) => lead.appointmentDate === today && isBooked(lead.bookingStatus))
    .sort((a, b) => (a.appointmentTime ?? '99').localeCompare(b.appointmentTime ?? '99'));
  const done = booked.filter((lead) => lead.bookingCompletedDate).length;
  return (
    <Card title="Today’s appointments" description={`${booked.length - done} to come, ${done} done`}>
      {booked.length === 0 ? (
        <p className="empty">No appointments today.</p>
      ) : (
        <ul className="short-list">
          {booked.slice(0, SHOWN).map((lead) => (
            <li key={lead.leadId}>
              <CustomerCell lead={lead} />
              <p>
                {lead.appointmentTime ? formatTime(lead.appointmentTime) : 'No time set'}
                <span className="cell-note">
                  {serviceText(lead)}, {artistOf(lead)}
                </span>
              </p>
              <span className={`badge badge-${lead.bookingCompletedDate ? 'good' : 'info'}`}>
                {lead.bookingCompletedDate ? 'Done' : 'Confirmed'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link to="/appointments" className="card-link">
        {booked.length > SHOWN ? `See all ${booked.length}` : 'See calendar'}
      </Link>
    </Card>
  );
}

/** The newest enquiries, with where they came from. */
export function LatestLeads({ leads }: { leads: readonly Lead[] }) {
  // Leads are kept in the order they were added
  const newest = leads.slice(-SHOWN).reverse();
  return (
    <Card title="Latest leads" description={`Newest ${newest.length}`}>
      {newest.length === 0 ? (
        <p className="empty">No leads yet.</p>
      ) : (
        <ul className="short-list">
          {newest.map((lead) => (
            <li key={lead.leadId}>
              <CustomerCell lead={lead} />
              <p>
                <span className="lead-source">
                  <SourceLogo source={lead.source} size={16} /> {lead.source}
                </span>
                <span className="cell-note">
                  {serviceText(lead)}, {formatDate(lead.date)}
                </span>
              </p>
              <StatusBadge status={lead.leadStatus} />
            </li>
          ))}
        </ul>
      )}
      <Link to="/leads" className="card-link">
        See all leads
      </Link>
    </Card>
  );
}

/** What to buy. Left out while nothing is low. */
export function LowStock({ branch }: { branch: BranchFilter }) {
  const book = useStock();
  const low = BRANCHES.filter((item) => branch === 'All' || item === branch).flatMap((place) => {
    const stock = stockIn(book.entries, place);
    return toBuy(book, place).map((product) => ({ place, product, have: stock.get(product.id) ?? 0 }));
  });
  if (low.length === 0) return null;
  return (
    <Card title="Low stock" description={`${low.length} to buy`}>
      <ul className="short-list">
        {low.slice(0, SHOWN).map(({ place, product, have }) => (
          <li key={`${place} ${product.id}`}>
            <p>
              <strong>{fullName(product)}</strong>
              {branch === 'All' && <span className="cell-note">{place}</span>}
            </p>
            <StockBar have={have} lowAt={product.lowAt} />
            <span className="late">{countText(have, product.unit)}</span>
          </li>
        ))}
      </ul>
      <Link to="/purchases?view=buy" className="card-link">
        {low.length > SHOWN ? `See all ${low.length}` : 'See what to buy'}
      </Link>
    </Card>
  );
}
