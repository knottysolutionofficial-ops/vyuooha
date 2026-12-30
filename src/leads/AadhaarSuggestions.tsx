import { aadhaarDigits, mobileDigits } from './leadForm';
import type { Lead } from '../types/lead';

/** Digits to type before anyone is suggested, so the list never shows every customer. */
const ENOUGH = 4;

/** The latest lead of each customer whose Aadhaar number may be the one being typed. */
export function aadhaarMatches(leads: readonly Lead[], typed: string, mobile: string): Lead[] {
  const digits = aadhaarDigits(typed);
  const phone = mobileDigits(mobile);
  const fits = (lead: Lead) =>
    digits === ''
      ? phone !== null && mobileDigits(lead.mobile) === phone
      : digits.length >= ENOUGH && digits.length < 12 && lead.aadhaarNumber.startsWith(digits);
  const found = new Map<string, Lead>();
  for (const lead of leads) if (lead.aadhaarNumber && fits(lead)) found.set(lead.aadhaarNumber, lead);
  return [...found.values()].slice(0, 5);
}

/** Customers already in the CRM. Only the last four digits are shown, because the number is private. */
export function AadhaarSuggestions({
  matches,
  onPick,
}: {
  matches: readonly Lead[];
  onPick: (lead: Lead) => void;
}) {
  if (matches.length === 0) return null;
  return (
    <ul className="suggestions" aria-label="Customers with this Aadhaar number">
      {matches.map((lead) => (
        <li key={lead.leadId}>
          <button type="button" onClick={() => onPick(lead)}>
            <strong>{lead.customerName}</strong>
            <span>
              •••• •••• {lead.aadhaarNumber.slice(-4)}, {lead.mobile}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
