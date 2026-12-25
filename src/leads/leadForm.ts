import {
  BOOKING_STATUSES,
  BRANCHES,
  INTEREST_LEVELS,
  LEAD_STATUSES,
  OCCUPATIONS,
  PAYMENT_METHODS,
  POST_STATUSES,
  SERVICES,
  SETS,
  SOURCES,
  type Bill,
  type Branch,
  type IsoDate,
  type Lead,
  type Sitting,
} from '../types/lead';
import { formatRupees } from '../utils/money';
import { billTotals, withPayment } from '../billing/bill';
import { withSitting } from '../removals/sittings';
import { serviceText } from './serviceText';
import { isBooked, isCallStatus, missingForPost, settle } from './workflow';

/** What the form holds while someone types. Text stays text until it is saved. */
export interface LeadFormValues {
  customerName: string;
  mobile: string;
  whatsappSame: boolean;
  whatsapp: string;
  occupation: string;
  aadhaarNumber: string;
  date: string;
  source: string;
  service: string;
  set: string;
  budget: string;
  branch: string;
  executive: string;
  interest: string;
  leadStatus: string;
  followUpDate: string;
  remarks: string;
  bookingStatus: string;
  artist: string;
  bookingConfirmedDate: string;
  appointmentDate: string;
  bookingCompletedDate: string;
  actualBudget: string;
  /** Money taken while filling in the form. Saving adds it to the bill. */
  paymentAmount: string;
  paymentMethod: string;
  starRating: string;
  tattooType: string;
  designDescription: string;
  bodyPlacement: string;
  size: string;
  /** Empty means "same as the booking". */
  tattooArtist: string;
  /** Empty means "same as the booking". */
  tattooDate: string;
  postStatus: string;
  igFbPostDate: string;
  ytPostDate: string;
  mainPageDate: string;
  clientPostShared: boolean;
  postUploaded: boolean;
}

export type LeadFormErrors = Partial<Record<keyof LeadFormValues, string>>;

export function emptyLeadForm(today: IsoDate, branch: Branch, executive: string): LeadFormValues {
  return {
    customerName: '',
    mobile: '',
    whatsappSame: true,
    whatsapp: '',
    occupation: '',
    aadhaarNumber: '',
    date: today,
    source: '',
    service: '',
    set: '',
    budget: '',
    branch,
    executive,
    interest: '',
    leadStatus: 'New',
    followUpDate: '',
    remarks: '',
    bookingStatus: 'Pending',
    artist: '',
    bookingConfirmedDate: '',
    appointmentDate: '',
    bookingCompletedDate: '',
    actualBudget: '',
    paymentAmount: '',
    paymentMethod: 'Cash',
    starRating: '',
    tattooType: '',
    designDescription: '',
    bodyPlacement: '',
    size: '',
    tattooArtist: '',
    tattooDate: '',
    postStatus: '',
    igFbPostDate: '',
    ytPostDate: '',
    mainPageDate: '',
    clientPostShared: false,
    postUploaded: false,
  };
}

export function leadToForm(lead: Lead): LeadFormValues {
  const details = lead.tattooDetails;
  return {
    customerName: lead.customerName,
    mobile: lead.mobile,
    whatsappSame: lead.whatsapp === lead.mobile,
    whatsapp: lead.whatsapp === lead.mobile ? '' : lead.whatsapp,
    occupation: lead.occupation ?? '',
    aadhaarNumber: lead.aadhaarNumber.replace(/(\d{4})(?=\d)/g, '$1 '),
    date: lead.date,
    source: lead.source,
    service: lead.service,
    set: lead.set ?? '',
    budget: String(lead.budget),
    branch: lead.branch,
    executive: lead.executive,
    interest: lead.interest ?? '',
    leadStatus: lead.leadStatus,
    followUpDate: lead.followUpDate ?? '',
    remarks: lead.remarks,
    bookingStatus: lead.bookingStatus,
    artist: lead.artist,
    bookingConfirmedDate: lead.bookingConfirmedDate ?? '',
    appointmentDate: lead.appointmentDate ?? '',
    bookingCompletedDate: lead.bookingCompletedDate ?? '',
    actualBudget: lead.actualBudget === null ? '' : String(lead.actualBudget),
    paymentAmount: '',
    paymentMethod: 'Cash',
    starRating: lead.starRating === null ? '' : String(lead.starRating),
    tattooType: details?.tattooType ?? '',
    designDescription: details?.designDescription ?? '',
    bodyPlacement: details?.bodyPlacement ?? '',
    size: details?.size ?? '',
    tattooArtist: details && details.artist !== lead.artist ? details.artist : '',
    tattooDate: details && details.date !== lead.bookingCompletedDate ? details.date : '',
    postStatus: lead.postStatus ?? '',
    igFbPostDate: lead.igFbPostDate ?? '',
    ytPostDate: lead.ytPostDate ?? '',
    mainPageDate: lead.mainPageDate ?? '',
    clientPostShared: lead.clientPostShared,
    postUploaded: lead.postUploaded,
  };
}

/** Applies one edit, plus the other fields that follow from it. */
export function changeField<K extends keyof LeadFormValues>(
  values: LeadFormValues,
  name: K,
  value: LeadFormValues[K],
  today: IsoDate,
): LeadFormValues {
  const next = { ...values, [name]: value };
  if (name === 'leadStatus') {
    if (value === 'Appointment Booked') next.bookingStatus = 'Advance Received';
    else if (value !== 'Lost') next.bookingStatus = 'Pending';
    else if (isBooked(values.bookingStatus)) next.bookingStatus = 'Cancelled';
  }
  if (name === 'bookingStatus') {
    if (value === 'Advance Received') next.leadStatus = 'Appointment Booked';
    else if (value === 'Cancelled') next.leadStatus = 'Lost';
    else if (!isCallStatus(values.leadStatus)) next.leadStatus = 'Contacted';
  }
  if (next.bookingStatus !== values.bookingStatus) {
    next.bookingCompletedDate =
      next.bookingStatus === 'Completed' ? values.bookingCompletedDate || today : '';
    if (isBooked(next.bookingStatus)) {
      next.bookingConfirmedDate ||= today;
      next.actualBudget ||= values.budget;
    }
  }
  if (next.bookingStatus === 'Completed') {
    next.leadStatus = missingForPost(next).length === 0 ? 'Completed' : 'Post Pending';
  }
  return next;
}

/** Which conditional parts of the form apply. Saving drops whatever is hidden. */
export function visibleSections(values: LeadFormValues) {
  const booked = isBooked(values.bookingStatus);
  // Work with a balance left is not Completed, but its details stay
  const finished =
    values.bookingStatus === 'Completed' || (booked && values.bookingCompletedDate !== '');
  return {
    set: values.service === 'Removal',
    booked,
    finished,
    postDates: finished && values.postStatus !== '' && values.postStatus !== "Don't Post",
    tattooDetails: finished && values.service === 'Tattoo',
  };
}

/** The payment the chosen booking status needs, or null when enough is paid already.
    Booking needs an advance. Completing needs everything that is left. */
export function paymentNeeded(
  values: LeadFormValues,
  bill: Bill | null,
): { kind: 'advance' | 'full'; balance: number } | null {
  const total = parseAmount(values.actualBudget) ?? 0;
  const { paid, balance } = bill ? billTotals(bill) : { paid: 0, balance: total };
  if (values.bookingStatus === 'Advance Received' && paid <= 0) return { kind: 'advance', balance };
  if (values.bookingStatus === 'Completed' && balance > 0) return { kind: 'full', balance };
  return null;
}

/** The fields that must be filled in, given what the form is showing. */
export function requiredFields(
  values: LeadFormValues,
  bill: Bill | null,
): (keyof LeadFormValues)[] {
  const { booked, finished, set } = visibleSections(values);
  return [
    'customerName',
    'mobile',
    ...(values.whatsappSame ? [] : (['whatsapp'] as const)),
    'date',
    'source',
    'service',
    'executive',
    ...(set && finished ? (['set'] as const) : []),
    ...(booked ? (['bookingConfirmedDate', 'actualBudget'] as const) : []),
    ...(paymentNeeded(values, bill) ? (['paymentAmount'] as const) : []),
    ...(finished ? (['bookingCompletedDate'] as const) : []),
  ];
}

/** The 10 digits of an Indian mobile number, or null. Accepts spaces, dashes and +91. */
export function mobileDigits(value: string): string | null {
  const digits = value.replace(/[\s-]/g, '').replace(/^(\+91|0)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export const aadhaarDigits = (value: string) => value.replace(/[\s-]/g, '');

/** Rupees, or null when the text is not an amount. */
export function parseAmount(value: string): number | null {
  const text = value.replace(/[\s,₹]/g, '');
  return /^\d+(\.\d{1,2})?$/.test(text) ? Number(text) : null;
}

/** Errors in the order the fields appear, so the first key is the first field to fix. */
export function validateLeadForm(
  values: LeadFormValues,
  today: IsoDate,
  bill: Bill | null = null,
): LeadFormErrors {
  const errors: LeadFormErrors = {};
  const { booked, finished, set } = visibleSections(values);
  const badMobile = 'Enter a 10-digit mobile number';
  const badAmount = 'Enter an amount in rupees, such as 2500';

  if (!values.customerName.trim()) errors.customerName = "Enter the customer's name";
  if (!mobileDigits(values.mobile)) errors.mobile = badMobile;
  if (!values.whatsappSame && !mobileDigits(values.whatsapp)) errors.whatsapp = badMobile;
  if (values.aadhaarNumber.trim() && !/^[2-9]\d{11}$/.test(aadhaarDigits(values.aadhaarNumber))) {
    errors.aadhaarNumber = 'Enter all 12 digits. An Aadhaar number never starts with 0 or 1';
  }
  if (!values.service) errors.service = 'Choose a service';
  if (!values.source) errors.source = 'Choose a source';
  if (!values.date) errors.date = 'Choose the enquiry date';
  else if (values.date > today) errors.date = 'The enquiry date cannot be in the future';
  if (set && finished && !values.set) errors.set = 'Choose the set that was done';
  if (values.budget && parseAmount(values.budget) === null) errors.budget = badAmount;
  if (!values.executive) errors.executive = 'Choose an executive';
  if (values.followUpDate && values.followUpDate < values.date) {
    errors.followUpDate = 'The follow-up cannot be before the enquiry date';
  }
  if (values.bookingStatus === 'Pending' && bill && billTotals(bill).paid > 0) {
    errors.bookingStatus = 'Money is already paid, so choose Advance Received or Cancelled';
  }
  if (booked) {
    if (!values.bookingConfirmedDate) errors.bookingConfirmedDate = 'Choose the day they booked';
    else if (values.bookingConfirmedDate > today) {
      errors.bookingConfirmedDate = 'This cannot be in the future';
    } else if (values.bookingConfirmedDate < values.date) {
      errors.bookingConfirmedDate = 'The booking cannot come before the enquiry date';
    } else if (
      finished &&
      values.bookingCompletedDate &&
      values.bookingConfirmedDate > values.bookingCompletedDate
    ) {
      errors.bookingConfirmedDate = 'The booking cannot come after the work was completed';
    }
  }
  if (booked && values.appointmentDate && values.appointmentDate < values.date) {
    errors.appointmentDate = 'The appointment cannot be before the enquiry date';
  }
  if (booked && parseAmount(values.actualBudget) === null) errors.actualBudget = badAmount;
  const due = paymentNeeded(values, bill);
  if (due && !errors.actualBudget) {
    const amount = parseAmount(values.paymentAmount);
    if (due.kind === 'advance') {
      if (!amount) errors.paymentAmount = 'An appointment is booked only after an advance. Enter what they paid';
      else if (amount > due.balance) errors.paymentAmount = 'This is more than the total amount';
    } else if (amount !== due.balance) {
      errors.paymentAmount = `The balance is ${formatRupees(due.balance)}. Work is completed only after full payment`;
    }
  }
  if (finished) {
    if (!values.bookingCompletedDate) errors.bookingCompletedDate = 'Choose the completion date';
    else if (values.bookingCompletedDate > today) {
      errors.bookingCompletedDate = 'The completion date cannot be in the future';
    } else if (values.bookingCompletedDate < values.date) {
      errors.bookingCompletedDate = 'The work cannot be completed before the enquiry date';
    }
  }
  return errors;
}

function oneOf<T extends string>(options: readonly T[], value: string): T | null {
  return options.find((option) => option === value) ?? null;
}

function must<T>(value: T | null, field: string): T {
  if (value === null) throw new Error(`Validate the form before saving: ${field}`);
  return value;
}

function formatMobile(value: string): string {
  const digits = must(mobileDigits(value), 'mobile');
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

/** Builds the lead from a form that has passed validateLeadForm, with any new payment on its bill.
    A new completed tattoo gets its actualId afterwards, from assignActualIds. */
export function formToLead(
  values: LeadFormValues,
  leadId: string,
  existing: Lead | undefined,
  today: IsoDate,
): Lead {
  const lead = leadFrom(values, leadId, existing, today);
  const finishedOn = lead.bookingCompletedDate;
  if (lead.bill && existing && finishedOn && !existing.bookingCompletedDate) {
    // The bill was started with the advance, before the work date and the removal set were certain
    const [first, ...others] = lead.bill.items;
    if (first) {
      const untouched = first.description === serviceText(existing);
      const description = untouched ? serviceText(lead) : first.description;
      lead.bill = { ...lead.bill, items: [{ ...first, description, date: finishedOn }, ...others] };
    }
  }
  if (paymentNeeded(values, lead.bill)) {
    lead.bill = withPayment(lead, {
      date: finishedOn ?? values.bookingConfirmedDate,
      amount: parseAmount(values.paymentAmount) ?? 0,
      method: oneOf(PAYMENT_METHODS, values.paymentMethod) ?? 'Cash',
    });
  }
  return settle(lead);
}

function leadFrom(
  values: LeadFormValues,
  leadId: string,
  existing: Lead | undefined,
  today: IsoDate,
): Lead {
  const show = visibleSections(values);
  const service = must(oneOf(SERVICES, values.service), 'service');
  const completedDate = show.finished ? values.bookingCompletedDate : null;
  const mobile = formatMobile(values.mobile);

  const base = {
    leadId,
    executive: values.executive,
    date: values.date,
    customerName: values.customerName.trim(),
    mobile,
    whatsapp: values.whatsappSame ? mobile : formatMobile(values.whatsapp),
    aadhaarNumber: aadhaarDigits(values.aadhaarNumber),
    source: must(oneOf(SOURCES, values.source), 'source'),
    budget: parseAmount(values.budget) ?? 0,
    followUpDate: values.followUpDate || null,
    interest: oneOf(INTEREST_LEVELS, values.interest),
    leadStatus: must(oneOf(LEAD_STATUSES, values.leadStatus), 'leadStatus'),
    bookingStatus: must(oneOf(BOOKING_STATUSES, values.bookingStatus), 'bookingStatus'),
    bookingConfirmedDate: show.booked ? values.bookingConfirmedDate : null,
    appointmentDate: show.booked ? values.appointmentDate || null : null,
    bookingCompletedDate: completedDate,
    remarks: values.remarks.trim(),
    artist: values.artist,
    starRating: show.finished && values.starRating ? Number(values.starRating) : null,
    occupation: oneOf(OCCUPATIONS, values.occupation),
    actualBudget: existing?.bill
      ? billTotals(existing.bill).total
      : show.booked
        ? parseAmount(values.actualBudget)
        : null,
    postStatus: show.finished ? oneOf(POST_STATUSES, values.postStatus) : null,
    igFbPostDate: show.postDates ? values.igFbPostDate || null : null,
    ytPostDate: show.postDates ? values.ytPostDate || null : null,
    mainPageDate: show.postDates ? values.mainPageDate || null : null,
    clientPostShared: show.postDates && values.clientPostShared,
    postUploaded: show.postDates && values.postUploaded,
    bill: existing?.bill ?? null,
    branch: must(oneOf(BRANCHES, values.branch), 'branch'),
    lastUpdated: today,
  };

  switch (service) {
    case 'Tattoo':
      return {
        ...base,
        service,
        set: null,
        // Each branch has its own count, so a lead that changes branch gets a new number
        actualId:
          show.tattooDetails && existing?.branch === base.branch ? existing.actualId : null,
        tattooDetails: completedDate
          ? {
              tattooType: values.tattooType.trim(),
              designDescription: values.designDescription.trim(),
              bodyPlacement: values.bodyPlacement.trim(),
              size: values.size.trim(),
              artist: values.tattooArtist || values.artist,
              date: values.tattooDate || completedDate,
            }
          : null,
      };
    case 'Removal': {
      const set = oneOf(SETS, values.set);
      const before: Sitting[] = existing && 'sittings' in existing ? existing.sittings : [];
      // Completing a removal finishes the set it was booked for. Later sets come from AddSetDialog
      const finishedNow =
        set &&
        completedDate &&
        !existing?.bookingCompletedDate &&
        !before.some((sitting) => sitting.set === set);
      return {
        ...base,
        service,
        set,
        sittings: finishedNow
          ? withSitting(before, { set, date: completedDate, artist: values.artist })
          : before,
        actualId: null,
        tattooDetails: null,
      };
    }
    case 'Piercing':
    case 'Academy':
    case 'Birthday':
      return { ...base, service, set: null, actualId: null, tattooDetails: null };
  }
}
