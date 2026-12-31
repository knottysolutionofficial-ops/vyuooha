import type { Suggestion } from '../components/SuggestField';
import { aadhaarDigits } from '../leads/leadForm';
import { isClient } from '../leads/workflow';
import type { Lead } from '../types/lead';
import { groupPeople, matchesSearch, visitDates, type Person } from './people';

const SHOWN = 6;
/** Digits to type before anyone is suggested, so the list never shows every customer. */
const ENOUGH_DIGITS = 4;

/** People already in the CRM whose Aadhaar number starts with what is typed. */
export function byAadhaar(leads: readonly Lead[], typed: string): Person[] {
  const digits = aadhaarDigits(typed);
  if (digits.length < ENOUGH_DIGITS || digits.length >= 12) return [];
  return groupPeople(leads)
    .filter((person) => person.leads.some((lead) => lead.aadhaarNumber.startsWith(digits)))
    .slice(0, SHOWN);
}

/** People already in the CRM, by name, mobile, lead ID or whole Aadhaar number. Names that start with
    what is typed come first. */
export function byNameOrMobile(leads: readonly Lead[], typed: string): Person[] {
  const text = typed.trim().toLowerCase();
  if (text.length < 2) return [];
  const starts = ({ leads: [latest] }: Person) => latest.customerName.toLowerCase().startsWith(text);
  return groupPeople(leads)
    .filter((person) => person.leads.some((lead) => matchesSearch(lead, typed)))
    .sort((a, b) => Number(starts(b)) - Number(starts(a)))
    .slice(0, SHOWN);
}

/** Cities that start with what is typed, then those with a later word that does. */
export function byCity(cities: readonly string[], typed: string): string[] {
  const text = typed.trim().toLowerCase();
  if (!text) return [];
  const found = cities.filter((city) => ` ${city.toLowerCase()}`.includes(` ${text}`));
  const starts = (city: string) => city.toLowerCase().startsWith(text);
  return [...found.filter(starts), ...found.filter((city) => !starts(city))]
    .filter((city) => city.toLowerCase() !== text)
    .slice(0, SHOWN);
}

/** What the studio knows them as: a client has finished work, anyone else has only enquired or booked. */
export function knownAs({ leads }: Person): string {
  if (!leads.some(isClient)) return 'Enquired before';
  const visits = visitDates(leads).length;
  return `Client, ${visits} ${visits === 1 ? 'visit' : 'visits'}`;
}

/** Only the last four digits of an Aadhaar number are shown, because it is private. */
export function personSuggestion(person: Person, withAadhaar = false): Suggestion {
  const [latest] = person.leads;
  const aadhaar = person.leads.find((lead) => lead.aadhaarNumber)?.aadhaarNumber;
  return {
    key: person.key,
    content: (
      <>
        <strong>{latest.customerName}</strong>
        <span>
          {withAadhaar && aadhaar && `•••• •••• ${aadhaar.slice(-4)}, `}
          {latest.mobile}, {knownAs(person)}
        </span>
      </>
    ),
  };
}
