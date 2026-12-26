import { amountsOf, receivedBetween } from '../billing/bill';
import { serviceText } from '../leads/serviceText';
import { reminderDate, remindersFor } from '../reminders/reminders';
import { isRemoval } from '../removals/sittings';
import type { IsoDate, Lead } from '../types/lead';
import { formatTattooNumber } from '../utils/leads';
import type { Cell, Sheet } from './xlsx';

const day = (date: IsoDate | null): Cell => (date ? { date } : null);
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

const LEAD_COLUMNS: readonly [string, (lead: Lead) => Cell][] = [
  ['Lead ID', (lead) => lead.leadId],
  ['Enquiry date', (lead) => day(lead.date)],
  ['Customer', (lead) => lead.customerName],
  ['Mobile', (lead) => lead.mobile],
  ['WhatsApp', (lead) => lead.whatsapp],
  // The whole number must never leave the CRM in a file: see the Lead type
  ['Aadhaar (last 4)', (lead) => lead.aadhaarNumber.slice(-4)],
  ['Branch', (lead) => lead.branch],
  ['Admin', (lead) => lead.executive],
  ['Source', (lead) => lead.source],
  ['Service', serviceText],
  ['Interest', (lead) => lead.interest],
  ['Occupation', (lead) => lead.occupation],
  ['Lead status', (lead) => lead.leadStatus],
  ['Follow-up date', (lead) => day(lead.followUpDate)],
  ['Booking status', (lead) => lead.bookingStatus],
  ['Booked on', (lead) => day(lead.bookingConfirmedDate)],
  ['Appointment', (lead) => day(lead.appointmentDate)],
  ['Work done', (lead) => day(lead.bookingCompletedDate)],
  ['Artist', (lead) => lead.tattooDetails?.artist || lead.artist],
  ['Budget (₹)', (lead) => lead.budget],
  ['Total (₹)', (lead) => lead.actualBudget],
  ['Paid (₹)', (lead) => amountsOf(lead).paid],
  ['Balance (₹)', (lead) => (lead.bill ? amountsOf(lead).balance : null)],
  ['Tattoo number', (lead) => (lead.actualId === null ? null : formatTattooNumber(lead.branch, lead.actualId))],
  ['Tattoo type', (lead) => lead.tattooDetails?.tattooType ?? null],
  ['Design', (lead) => lead.tattooDetails?.designDescription ?? null],
  ['Placement', (lead) => lead.tattooDetails?.bodyPlacement ?? null],
  ['Size', (lead) => lead.tattooDetails?.size ?? null],
  ['Rating', (lead) => lead.starRating],
  ['Post', (lead) => lead.postStatus],
  ['IG/FB date', (lead) => day(lead.igFbPostDate)],
  ['YouTube date', (lead) => day(lead.ytPostDate)],
  ['Main page date', (lead) => day(lead.mainPageDate)],
  ['Uploaded', (lead) => yesNo(lead.postUploaded)],
  ['Shared with client', (lead) => yesNo(lead.clientPostShared)],
  ['Remarks', (lead) => lead.remarks],
  ['Last changed', (lead) => day(lead.lastUpdated)],
];

function leadSheet(name: string, leads: readonly Lead[]): Sheet {
  return {
    name,
    headers: LEAD_COLUMNS.map(([header]) => header),
    rows: leads.map((lead) => LEAD_COLUMNS.map(([, value]) => value(lead))),
  };
}

const who = (lead: Lead): Cell[] => [lead.leadId, lead.customerName, lead.mobile, lead.branch];
const WHO = ['Lead ID', 'Customer', 'Mobile', 'Branch'];

/** Everything in the CRM on one day, for both branches. */
export function backupSheets(leads: readonly Lead[], today: IsoDate): Sheet[] {
  const changed = leads.filter((lead) => lead.lastUpdated === today);
  const waiting = remindersFor(leads, today, true);
  return [
    {
      name: 'Summary',
      headers: ['Daily backup', 'Value'],
      rows: [
        ['Date', { date: today }],
        ['New enquiries today', leads.filter((lead) => lead.date === today).length],
        ['Leads added or changed today', changed.length],
        ['Work completed today', leads.filter((lead) => lead.bookingCompletedDate === today).length],
        ['Money received today (₹)', receivedBetween(leads, today, today)],
        ...waiting.map(({ title, leads: items }): Cell[] => [title, items.length]),
        ['All leads', leads.length],
      ],
    },
    leadSheet('Changed today', changed),
    {
      name: 'Pending work',
      headers: ['What', ...WHO, 'Service', 'Admin', 'Date'],
      rows: waiting.flatMap(({ kind, title, leads: items }) =>
        items.map((lead) => [title, ...who(lead), serviceText(lead), lead.executive, day(reminderDate(kind, lead))]),
      ),
    },
    leadSheet('All leads', leads),
    {
      name: 'Bill items',
      headers: [...WHO, 'Service', 'Work date', 'Price (₹)', 'Discount (₹)', 'Offer on the bill (%)'],
      rows: leads.flatMap((lead) =>
        (lead.bill?.items ?? []).map((item) => [
          ...who(lead), item.description, day(item.date), item.price, item.discount, lead.bill?.offerPercent ?? 0,
        ]),
      ),
    },
    {
      name: 'Payments',
      headers: [...WHO, 'Paid on', 'Amount (₹)', 'Method'],
      rows: leads.flatMap((lead) =>
        (lead.bill?.payments ?? []).map((item) => [...who(lead), day(item.date), item.amount, item.method]),
      ),
    },
    {
      name: 'Removal sets',
      headers: [...WHO, 'Set', 'Done on', 'Artist'],
      rows: leads
        .filter(isRemoval)
        .flatMap((lead) => lead.sittings.map((item) => [...who(lead), item.set, day(item.date), item.artist])),
    },
  ];
}
