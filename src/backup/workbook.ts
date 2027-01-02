import { minutesAt, type AttendanceDay, type LeaveRequest } from '../attendance/attendance';
import { addedNumbers, addedServices } from '../billing/added';
import { amountsOf, receivedBetween } from '../billing/bill';
import { serviceText } from '../leads/serviceText';
import type { StaffRating } from '../performance/RatingsContext';
import { reminderDate, remindersFor } from '../reminders/reminders';
import { isRemoval } from '../removals/sittings';
import type { Expense } from '../stock/expenses';
import { costOf, fullName, lastPurchase, movementsIn, statusOf, stockIn, tidy, type StockBook } from '../stock/stock';
import { BRANCHES, type IsoDate, type Lead } from '../types/lead';
import { formatTime } from '../utils/dates';
import type { Cell, Sheet } from './xlsx';

const day = (date: IsoDate | null): Cell => (date ? { date } : null);
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/** In the order of the studio's own sheet. */
const LEAD_COLUMNS: readonly [string, (lead: Lead) => Cell][] = [
  ['Lead ID', (lead) => lead.leadId],
  ['Executive', (lead) => lead.executive],
  ['Enquiry date', (lead) => day(lead.date)],
  ['Customer', (lead) => lead.customerName],
  ['Mobile', (lead) => lead.mobile],
  ['WhatsApp', (lead) => lead.whatsapp],
  ['City', (lead) => lead.city ?? null],
  ['Source', (lead) => lead.source],
  ['Direct visit', (lead) => yesNo(lead.directVisit ?? false)],
  ['Service', serviceText],
  ['Size', (lead) => lead.tattooDetails?.size ?? null],
  ['Placement', (lead) => lead.tattooDetails?.bodyPlacement ?? null],
  ['Budget (₹)', (lead) => lead.budget],
  ['Preferred date', (lead) => day(lead.preferredDate ?? null)],
  ['Follow-up date', (lead) => day(lead.followUpDate)],
  ['Lead status', (lead) => lead.leadStatus],
  ['Booking status', (lead) => lead.bookingStatus],
  ['Booked on', (lead) => day(lead.bookingConfirmedDate)],
  ['Appointment', (lead) => day(lead.appointmentDate)],
  ['Appointment time', (lead) => (lead.appointmentTime ? formatTime(lead.appointmentTime) : null)],
  ['Work done', (lead) => day(lead.bookingCompletedDate)],
  ['Remarks', (lead) => lead.remarks],
  ['Artist', (lead) => lead.tattooDetails?.artist || lead.artist],
  ['Rating', (lead) => lead.starRating],
  ['Occupation', (lead) => lead.occupation],
  // The whole number must never leave the CRM in a file: see the Lead type
  ['Aadhaar (last 4)', (lead) => lead.aadhaarNumber.slice(-4)],
  ['Total (₹)', (lead) => lead.actualBudget],
  ['Paid (₹)', (lead) => amountsOf(lead).paid],
  ['Balance (₹)', (lead) => (lead.bill ? amountsOf(lead).balance : null)],
  ['Service number', (lead) => lead.actualId],
  ['Tattoo type', (lead) => lead.tattooDetails?.tattooType ?? null],
  ['Design', (lead) => lead.tattooDetails?.designDescription ?? null],
  ['Post', (lead) => lead.postStatus],
  ['IG/FB date', (lead) => day(lead.igFbPostDate)],
  ['Shared with client', (lead) => yesNo(lead.clientPostShared)],
  ['YouTube date', (lead) => day(lead.ytPostDate)],
  ['Main page date', (lead) => day(lead.mainPageDate)],
  ['Uploaded', (lead) => yesNo(lead.postUploaded)],
  ['Last changed', (lead) => day(lead.lastUpdated)],
  ['Branch', (lead) => lead.branch],
  ['Client type', (lead) => lead.clientType ?? null],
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

function stockSheets({ products, entries }: StockBook): Sheet[] {
  const inBranch = BRANCHES.map((branch) => stockIn(entries, branch));
  const moves = BRANCHES.flatMap((branch) => movementsIn(entries, branch).map((move) => ({ branch, ...move })));
  return [
    {
      name: 'Stock',
      headers: ['Product', 'Group', 'Counted in', ...BRANCHES.flatMap((branch) => [branch, `${branch} status`]), 'Warn at', 'Last price (₹)', 'In use'],
      rows: products.map((product) => {
        const last = lastPurchase(entries, product.id);
        return [
          fullName(product), product.category, product.unit,
          ...inBranch.flatMap((stock): Cell[] => [
            stock.get(product.id) ?? null, statusOf(product, stock.get(product.id)),
          ]),
          product.lowAt, last && tidy(last.price), yesNo(product.active),
        ];
      }),
    },
    {
      name: 'Stock history',
      headers: ['Date', 'Branch', 'Product', 'Change', 'What', 'Lead ID', 'Supplier or person', 'Note', 'Saved by'],
      rows: moves.map(({ branch, entry, line, quantity }) => {
        const product = products.find(({ id }) => id === line.productId);
        return [
          day(entry.date), branch, product ? fullName(product) : null, quantity,
          line.kit ? 'Aftercare kit' : entry.kind, entry.leadId ?? null, entry.supplier ?? entry.person ?? null,
          entry.note, entry.by,
        ];
      }),
    },
    {
      name: 'Purchases',
      headers: ['Date', 'Branch', 'Bought from', 'Bill number', 'Products', 'Total (₹)', 'Paid by', 'Saved by'],
      rows: entries
        .filter(({ kind }) => kind === 'Purchase')
        .map((entry) => [
          day(entry.date), entry.branch, entry.supplier ?? null, entry.billNo ?? null, entry.lines.length,
          costOf(entry), entry.method || 'Not paid yet', entry.by,
        ]),
    },
  ];
}

/** Everything in the CRM on one day, for both branches. */
export function backupSheets(
  leads: readonly Lead[],
  today: IsoDate,
  ratings: readonly (StaffRating & { name: string })[],
  attendance: readonly (AttendanceDay & { name: string })[],
  requests: readonly (LeaveRequest & { name: string })[] = [],
  stock: StockBook = { products: [], entries: [], lists: {} },
  expenses: readonly Expense[] = [],
): Sheet[] {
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
      headers: ['What', ...WHO, 'Service', 'Executive', 'Date'],
      rows: waiting.flatMap(({ kind, title, leads: items }) =>
        items.map((lead) => [title, ...who(lead), serviceText(lead), lead.executive, day(reminderDate(kind, lead))]),
      ),
    },
    leadSheet('All leads', leads),
    {
      name: 'Bill items',
      headers: [...WHO, 'Service', 'Work date', 'Price (₹)', 'Discount (₹)', 'Offer on the bill (%)', 'Service number'],
      rows: leads.flatMap((lead) => {
        const added = addedServices(lead);
        const numbers = addedNumbers(lead);
        return (lead.bill?.items ?? []).map((item, index) => {
          const number =
            index === 0 ? lead.actualId : numbers[added.findIndex((other) => other.item === item)]?.actualId;
          return [
            ...who(lead), item.description, day(item.date), item.price, item.discount, lead.bill?.offerPercent ?? 0,
            number ?? null,
          ];
        });
      }),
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
    {
      name: 'Staff ratings',
      headers: ['Name', 'Branch', 'Month', 'Stars', 'Note', 'Rated by', 'Rated on'],
      rows: ratings.map((item) => [
        item.name, item.branch ?? 'Both', item.month, item.stars, item.note, item.ratedBy, day(item.ratedOn),
      ]),
    },
    {
      // No salaries: the backup is also saved on the executives' computers
      name: 'Attendance',
      headers: ['Date', 'Name', 'Office', 'Login', 'Lunch start', 'Lunch end', 'Logout', 'Hours', 'Marked as', 'Corrected by'],
      rows: [...attendance]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((item) => {
          const minutes = minutesAt(item);
          return [
            day(item.date), item.name, item.branch,
            item.login ? formatTime(item.login) : null, item.lunchOut ? formatTime(item.lunchOut) : null,
            item.lunchIn ? formatTime(item.lunchIn) : null, item.logout ? formatTime(item.logout) : null,
            minutes === null ? null : Math.round((minutes / 60) * 100) / 100,
            item.mark === 'off' ? 'Week off' : item.mark === 'leave' ? 'Leave' : item.half ? 'Half day' : null, item.changedBy,
          ];
        }),
    },
    {
      // No reasons, for the same cause: they can be private
      name: 'Leave requests',
      headers: ['Name', 'What', 'From', 'To', 'Instead of', 'Asked on', 'Status', 'Decided by'],
      rows: [...requests]
        .sort((a, b) => a.from.localeCompare(b.from))
        .map((item) => [
          item.name, item.part ? `${item.kind}, ${item.part.toLowerCase()}` : item.kind, day(item.from), day(item.to),
          day(item.insteadOf ?? null), day(item.askedOn), item.status, item.decidedBy,
        ]),
    },
    ...stockSheets(stock),
    {
      name: 'Expenses',
      headers: ['Date', 'Branch', 'What for', 'Amount (₹)', 'Paid to', 'Paid by', 'Every month', 'Note', 'Saved by'],
      rows: expenses.map((item) => [
        day(item.date), item.branch, item.category, item.amount, item.paidTo, item.method || 'Not paid yet',
        yesNo(item.monthly), item.note, item.by,
      ]),
    },
  ];
}
