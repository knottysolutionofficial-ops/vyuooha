import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { LEAD_STATUSES, type Bill, type Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { requiredFields, visibleSections, type LeadFormErrors, type LeadFormValues } from './leadForm';

export interface FormSection {
  id: string;
  title: string;
  fields: readonly (keyof LeadFormValues)[];
}

interface LeadSummaryProps {
  values: LeadFormValues;
  sections: readonly FormSection[];
  /** Everything still wrong, whether or not the form shows it yet. */
  problems: LeadFormErrors;
  /** True once someone has tried to save. */
  showProblems: boolean;
  /** Other leads with the same mobile number. */
  history: readonly Lead[];
  bill: Bill | null;
}

/** Follows the form as it is filled in: who the lead is, what is left, and links to each section. */
export function LeadSummary({
  values,
  sections,
  problems,
  showProblems,
  history,
  bill,
}: LeadSummaryProps) {
  const required = requiredFields(values, bill);
  const done = required.filter((name) => !problems[name]).length;
  const name = values.customerName.trim();
  const { booked, wishes } = visibleSections(values);
  const onVisit = booked && values.directVisit && values.appointmentDate === values.date;
  const nextDate = booked ? values.appointmentDate : values.followUpDate;
  const price = booked ? values.actualBudget : values.budget;
  const status = LEAD_STATUSES.find((item) => item === values.leadStatus);

  return (
    <aside className="lead-summary" aria-label="Lead summary">
      <div className="summary-person">
        <span className="avatar" aria-hidden="true">
          {name.charAt(0).toUpperCase() || '?'}
        </span>
        <div>
          <strong>{name || 'New customer'}</strong>
          <p>{values.mobile || 'No mobile yet'}</p>
        </div>
      </div>
      <div className="summary-badges">
        {status && <StatusBadge status={status} />}
      </div>
      <dl className="summary-facts">
        <div>
          <dt>Service</dt>
          <dd>{values.service || 'Not set'}</dd>
        </div>
        <div>
          <dt>Branch</dt>
          <dd>{values.branch}</dd>
        </div>
        {(booked || wishes) && (
          <>
            {!onVisit && (
              <div>
                <dt>{booked ? 'Appointment' : 'Follow-up'}</dt>
                <dd>{nextDate ? formatDate(nextDate) : 'Not set'}</dd>
              </div>
            )}
            <div>
              <dt>{booked ? 'Total' : 'Budget'}</dt>
              <dd>{price ? `₹${price}` : 'Not set'}</dd>
            </div>
          </>
        )}
      </dl>

      <div className="summary-progress">
        <p id="lead-progress">
          {done} of {required.length} required fields done
        </p>
        <progress aria-labelledby="lead-progress" value={done} max={required.length} />
      </div>

      <nav aria-label="Form sections">
        <ul>
          {sections.map((section) => {
            const wrong = section.fields.filter((field) => problems[field]).length;
            return (
              <li key={section.id}>
                <a href={`#${section.id}`}>
                  {section.title}
                  {showProblems && wrong > 0 && <span className="to-fix">{wrong} to fix</span>}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {history.length > 0 && (
        <div className="summary-history">
          <h2>Other enquiries</h2>
          <ul>
            {history.map((item) => (
              <li key={item.leadId}>
                <Link to={`/leads/${item.leadId}`}>{item.leadId}</Link>
                <span>
                  {item.service}, {item.leadStatus}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
