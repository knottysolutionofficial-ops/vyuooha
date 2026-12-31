import {
  BOOKING_STATUSES,
  BRANCHES,
  CLIENT_TYPES,
  LEAD_STATUSES,
  OCCUPATIONS,
  PAYMENT_METHODS,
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
import { priceOf } from '../pricing/prices';
import { withSitting } from '../removals/sittings';
import { serviceText } from './serviceText';
import { isBooked, isCallStatus, settle } from './workflow';

/** What the form holds while someone types. Text stays text until it is saved. */
export interface LeadFormValues {
  clientType: string;
  customerName: string;
  mobile: string;
  whatsappSame: boolean;
  whatsapp: string;
  city: string;
  occupation: string;
  aadhaarNumber: string;
  date: string;
  source: string;
  directVisit: boolean;
  service: string;
  set: string;
  budget: string;
  /** The day the customer asked for. No longer asked, but kept for leads that have one. */
  preferredDate: string;
  branch: string;
  executive: string;
  leadStatus: string;
  followUpDate: string;
  remarks: string;
  bookingStatus: string;
  artist: string;
  bookingConfirmedDate: string;
  appointmentDate: string;
  appointmentTime: string;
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
}

export type LeadFormErrors = Partial<Record<keyof LeadFormValues, string>>;

export function emptyLeadForm(today: IsoDate, branch: Branch, executive: string): LeadFormValues {
  return {
    clientType: 'New client',
    customerName: '',
    mobile: '',
    whatsappSame: true,
    whatsapp: '',
    city: '',
    occupation: '',
    aadhaarNumber: '',
    date: today,
    source: '',
    directVisit: false,
    service: '',
    set: '',
    budget: '',
    preferredDate: '',
    branch,
    executive,
    leadStatus: 'New',
    followUpDate: '',
    remarks: '',
    bookingStatus: 'Pending',
    artist: '',
    bookingConfirmedDate: '',
    appointmentDate: '',
    appointmentTime: '',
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
  };
}

/** Who the customer is, taken from their earlier leads, latest first. What they want this time is
    asked again, and so is the source, because reports count where each enquiry came from. */
export function returningCustomer(leads: readonly [Lead, ...Lead[]]): Partial<LeadFormValues> {
  const [latest] = leads.map(leadToForm);
  if (!latest) return {};
  const known = (name: 'city' | 'occupation' | 'aadhaarNumber') =>
    leads.map((lead) => leadToForm(lead)[name]).find(Boolean) ?? '';
  const { customerName, mobile, whatsappSame, whatsapp } = latest;
  return {
    clientType: 'Existing client',
    customerName,
    mobile,
    whatsappSame,
    whatsapp,
    city: known('city'),
    occupation: known('occupation'),
    aadhaarNumber: known('aadhaarNumber'),
  };
}

export function leadToForm(lead: Lead): LeadFormValues {
  const details = lead.tattooDetails;
  return {
    clientType: lead.clientType ?? '',
    customerName: lead.customerName,
    mobile: lead.mobile,
    whatsappSame: lead.whatsapp === lead.mobile,
    whatsapp: lead.whatsapp === lead.mobile ? '' : lead.whatsapp,
    city: lead.city ?? '',
    occupation: lead.occupation ?? '',
    aadhaarNumber: lead.aadhaarNumber.replace(/(\d{4})(?=\d)/g, '$1 '),
    date: lead.date,
    source: lead.source,
    directVisit: lead.directVisit ?? false,
    service: lead.service,
    set: lead.set ?? '',
    budget: String(lead.budget),
    preferredDate: lead.preferredDate ?? '',
    branch: lead.branch,
    executive: lead.executive,
    leadStatus: lead.leadStatus,
    followUpDate: lead.followUpDate ?? '',
    remarks: lead.remarks,
    bookingStatus: lead.bookingStatus,
    artist: lead.artist,
    bookingConfirmedDate: lead.bookingConfirmedDate ?? '',
    appointmentDate: lead.appointmentDate ?? '',
    appointmentTime: lead.appointmentTime ?? '',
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
    tattooDate: details && details.date !== lead.bookingCompletedDate ? (details.date ?? '') : '',
  };
}

/** The price list's amount for the chosen style and size, or empty when it is not known. */
function priceOfTattoo({ service, tattooType, size }: LeadFormValues): string {
  if (service !== 'Tattoo') return '';
  return String(priceOf(service, { kind: tattooType, size })?.amount ?? '');
}

/** Applies one edit, plus the other fields that follow from it. */
export function changeField<K extends keyof LeadFormValues>(
  values: LeadFormValues,
  name: K,
  value: LeadFormValues[K],
  today: IsoDate,
): LeadFormValues {
  const next = { ...values, [name]: value };
  // A price worked out for another service does not count
  if (name === 'service' && !isBooked(values.bookingStatus)) next.actualBudget = '';
  // Older leads can have another artist or day for the tattoo itself. A new choice replaces it
  if (name === 'artist') next.tattooArtist = '';
  if (name === 'bookingCompletedDate') next.tattooDate = '';
  if (name === 'source' && value === 'Walk-in') next.directVisit = true;
  if (name === 'leadStatus') {
    if (value === 'Appointment Booked') next.bookingStatus = 'Advance Received';
    else if (value !== 'Lost') next.bookingStatus = 'Pending';
    else if (isBooked(values.bookingStatus)) next.bookingStatus = 'Cancelled';
  }
  if (name === 'bookingStatus') {
    if (value === 'Advance Received') next.leadStatus = 'Appointment Booked';
    else if (value === 'Completed') next.leadStatus = 'Post Pending';
    else if (value === 'Cancelled') next.leadStatus = 'Lost';
    else if (!isCallStatus(values.leadStatus)) next.leadStatus = 'Contacted';
  }
  if (next.bookingStatus !== values.bookingStatus) {
    next.bookingCompletedDate =
      next.bookingStatus === 'Completed' ? values.bookingCompletedDate || today : '';
    if (isBooked(next.bookingStatus)) {
      next.bookingConfirmedDate ||= today;
      next.actualBudget ||= priceOfTattoo(values) || (values.directVisit ? '' : values.budget);
    }
    if (
      next.bookingStatus === 'Advance Received' &&
      !values.directVisit &&
      values.preferredDate >= today
    ) {
      next.appointmentDate ||= values.preferredDate;
    }
  }
  // A direct visitor is already here, so they are booked for and on the day of the visit
  if (isBooked(next.bookingStatus)) {
    const onVisit = values.appointmentDate === values.date;
    if (!next.directVisit) {
      if (values.directVisit && onVisit) next.appointmentDate = '';
    } else if (!values.directVisit || !isBooked(values.bookingStatus)) {
      next.appointmentDate ||= next.date;
      if (next.bookingConfirmedDate === today) next.bookingConfirmedDate = next.date;
    } else if (name === 'date') {
      if (onVisit) next.appointmentDate = next.date;
      if (values.bookingConfirmedDate === values.date) next.bookingConfirmedDate = next.date;
    }
  }
  return next;
}

/** The one question the form asks about the booking. Lead status and booking status follow from it. */
export const STAGES = ['Open enquiry', 'Booked', 'Completed', 'Cancelled'] as const;
export type Stage = (typeof STAGES)[number];

/** Someone who is already at the studio is not an open enquiry. */
export const stagesFor = ({ directVisit }: LeadFormValues): readonly Stage[] =>
  directVisit ? STAGES.filter((stage) => stage !== 'Open enquiry') : STAGES;

export function stageOf({ bookingStatus, leadStatus }: LeadFormValues): Stage {
  if (bookingStatus === 'Completed') return 'Completed';
  if (bookingStatus === 'Advance Received') return 'Booked';
  return bookingStatus === 'Cancelled' || leadStatus === 'Lost' ? 'Cancelled' : 'Open enquiry';
}

/** Which conditional parts of the form apply. Saving drops whatever is hidden. */
export function visibleSections(values: LeadFormValues) {
  const booked = isBooked(values.bookingStatus);
  // Work with a balance left is not Completed, but its details stay
  const finished =
    values.bookingStatus === 'Completed' || (booked && values.bookingCompletedDate !== '');
  return {
    set: values.service === 'Removal',
    tattoo: values.service === 'Tattoo',
    /** Budget, wished day and next call. Not for someone who is already at the studio. */
    wishes: !values.directVisit,
    booked,
    finished,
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
    ...(values.directVisit ? (['bookingStatus'] as const) : []),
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
  const { booked, finished, set, wishes } = visibleSections(values);
  const badMobile = 'Enter a 10-digit mobile number';
  const badAmount = 'Enter an amount in rupees, such as 2500';

  if (!values.date) errors.date = 'Choose the enquiry date';
  else if (values.date > today) errors.date = 'The enquiry date cannot be in the future';
  if (!values.executive) errors.executive = 'This branch has no executive. Add one on the Users page';
  if (!values.customerName.trim()) errors.customerName = "Enter the customer's name";
  if (!mobileDigits(values.mobile)) errors.mobile = badMobile;
  if (!values.whatsappSame && !mobileDigits(values.whatsapp)) errors.whatsapp = badMobile;
  if (values.aadhaarNumber.trim() && !/^[2-9]\d{11}$/.test(aadhaarDigits(values.aadhaarNumber))) {
    errors.aadhaarNumber = 'Enter all 12 digits. An Aadhaar number never starts with 0 or 1';
  }
  if (!values.source) errors.source = 'Choose a source';
  if (!values.service) errors.service = 'Choose a service';
  if (set && finished && !values.set) errors.set = 'Choose the set that was done';
  // The total takes the place of the budget once booked
  if (wishes && !booked && values.budget && parseAmount(values.budget) === null) errors.budget = badAmount;
  if (wishes && !booked && values.followUpDate && values.followUpDate < values.date) {
    errors.followUpDate = 'The follow-up cannot be before the enquiry date';
  }
  if (values.directVisit && stageOf(values) === 'Open enquiry') {
    errors.bookingStatus = 'Choose Booked, Completed or Cancelled';
  }
  if (values.bookingStatus === 'Pending' && bill && billTotals(bill).paid > 0) {
    errors.bookingStatus = 'Money is already paid, so choose Booked or Cancelled';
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
  // Finished work no longer shows its appointment
  if (booked && !finished && values.appointmentDate && values.appointmentDate < values.date) {
    errors.appointmentDate = 'The appointment cannot be before the enquiry date';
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
    Newly completed work gets its actualId afterwards, from assignActualIds. */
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
  const describesTattoo = [
    values.tattooType,
    values.designDescription,
    values.bodyPlacement,
    values.size,
    values.tattooArtist,
    values.tattooDate,
  ].some((text) => text.trim());
  const posted = show.finished ? existing : undefined;
  // The form does not show a call set for a direct visitor later, so saving must not wipe it
  const followUpDate = show.wishes
    ? values.followUpDate
    : existing?.directVisit
      ? existing.followUpDate
      : null;

  const branch = must(oneOf(BRANCHES, values.branch), 'branch');
  const base = {
    leadId,
    executive: values.executive,
    date: values.date,
    customerName: values.customerName.trim(),
    mobile,
    whatsapp: values.whatsappSame ? mobile : formatMobile(values.whatsapp),
    ...(oneOf(CLIENT_TYPES, values.clientType)
      ? { clientType: must(oneOf(CLIENT_TYPES, values.clientType), 'clientType') }
      : {}),
    city: values.city.trim(),
    aadhaarNumber: aadhaarDigits(values.aadhaarNumber),
    source: must(oneOf(SOURCES, values.source), 'source'),
    ...(values.directVisit ? { directVisit: true } : {}),
    budget: (show.wishes && parseAmount(values.budget)) || 0,
    preferredDate: (show.wishes && values.preferredDate) || null,
    followUpDate: show.booked ? null : followUpDate || null,
    leadStatus: must(oneOf(LEAD_STATUSES, values.leadStatus), 'leadStatus'),
    bookingStatus: must(oneOf(BOOKING_STATUSES, values.bookingStatus), 'bookingStatus'),
    bookingConfirmedDate: show.booked ? values.bookingConfirmedDate : null,
    appointmentDate: show.booked ? values.appointmentDate || null : null,
    appointmentTime:
      show.booked && values.appointmentDate ? values.appointmentTime || null : null,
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
    // Only the Posts page changes these
    postStatus: posted?.postStatus ?? null,
    igFbPostDate: posted?.igFbPostDate ?? null,
    ytPostDate: posted?.ytPostDate ?? null,
    mainPageDate: posted?.mainPageDate ?? null,
    clientPostShared: posted?.clientPostShared ?? false,
    postUploaded: posted?.postUploaded ?? false,
    bill: existing?.bill ?? null,
    branch,
    // Each service has its own count in each branch, so changing either gives a new number
    actualId:
      show.finished && existing?.branch === branch && existing.service === service
        ? existing.actualId
        : null,
    ...(show.finished && existing?.branch === branch && existing.addedIds
      ? { addedIds: existing.addedIds }
      : {}),
    lastUpdated: today,
  };

  switch (service) {
    case 'Tattoo':
      return {
        ...base,
        service,
        set: null,
        tattooDetails: completedDate || describesTattoo
          ? {
              tattooType: values.tattooType.trim(),
              designDescription: values.designDescription.trim(),
              bodyPlacement: values.bodyPlacement.trim(),
              size: values.size.trim(),
              // Until the booking the artist is only a wish, and another may take it
              artist: show.booked ? values.tattooArtist || values.artist : '',
              date: (show.booked && values.tattooDate) || completedDate || null,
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
        tattooDetails: null,
      };
    }
    case 'Piercing':
    case 'Academy':
    case 'Birthday':
      return { ...base, service, set: null, tattooDetails: null };
  }
}
