export const SOURCES = [
  'Meta',
  'Google',
  'WhatsApp',
  'Instagram',
  'Facebook',
  'YouTube',
  'Referral',
  'Walk-in',
] as const;
export const SERVICES = [
  'Tattoo',
  'Piercing',
  'Removal',
  'Academy',
  'Birthday',
] as const;
/** From Appointment Booked on, `settle` in leads/workflow.ts works the status out from the money and
    the post, so nobody can skip a step. */
export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Follow-up 1',
  'Follow-up 2',
  'Follow-up 3',
  'Appointment Booked',
  'Post Pending',
  'Completed',
  'Lost',
  'Not Answered',
] as const;
/** Advance Received is a booked appointment. Completed means the work is done and fully paid. */
export const BOOKING_STATUSES = [
  'Pending',
  'Advance Received',
  'Completed',
  'Cancelled',
] as const;
export const OCCUPATIONS = [
  'Electrician',
  'Civil Engineer',
  'Plumber',
  'Driver',
  'Flex Marketing',
  'Digital Marketing',
  'Carpenter',
  'System Service',
  'Engineering Student',
  'Others',
] as const;
/** Tattoo removal sittings. */
export const SETS = [
  'Set 01',
  'Set 02',
  'Set 03',
  'Set 04',
  'Set 05',
  'Set 06',
  'Set 07',
  'Set 08',
  'Set 09',
  'Set 10',
] as const;
export const POST_STATUSES = ['With Face', 'Without Face', "Don't Post"] as const;
export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank transfer'] as const;
export const BRANCHES = ['Coimbatore', 'Ramanathapuram'] as const;

/** Put before a lead ID, after the branch code, because each service keeps its own count in each branch. */
export const SERVICE_CODES = {
  Tattoo: 'TAT',
  Piercing: 'PIR',
  Removal: 'REM',
  Academy: 'ACA',
  Birthday: 'BIR',
} as const satisfies Record<(typeof SERVICES)[number], string>;

/** Put before a service number, because each branch keeps its own counts. */
export const BRANCH_CODES = { Coimbatore: 'CBE', Ramanathapuram: 'RMD' } as const;

export type Source = (typeof SOURCES)[number];
export type Service = (typeof SERVICES)[number];
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type Occupation = (typeof OCCUPATIONS)[number];
export type RemovalSet = (typeof SETS)[number];
export type PostStatus = (typeof POST_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type Branch = (typeof BRANCHES)[number];
export type BranchFilter = 'All' | Branch;

/** Calendar date as YYYY-MM-DD. */
export type IsoDate = string;

/** Size and placement can come with the enquiry. The rest follows once the tattoo is booked. */
export interface TattooDetails {
  tattooType: string;
  designDescription: string;
  bodyPlacement: string;
  size: string;
  /** Empty before the booking: then the lead's own artist counts. */
  artist: string;
  /** Null while the tattoo is only booked. */
  date: IsoDate | null;
}

/** One finished removal sitting. */
export interface Sitting {
  set: RemovalSet;
  date: IsoDate;
  artist: string;
}

/** One service on a bill. Amounts are in rupees. */
export interface BillItem {
  description: string;
  /** The day the work was done */
  date: IsoDate;
  price: number;
  discount: number;
}

/** The running number of a service that was added on the bill. */
export interface AddedId {
  service: Service;
  actualId: number;
}

export interface Payment {
  date: IsoDate;
  amount: number;
  method: PaymentMethod;
}

export interface Bill {
  items: BillItem[];
  /** The redeem offer, as a share of the amount after discounts. It grows when services are added. */
  offerPercent: number;
  payments: Payment[];
  /** 1 at first. Goes up when the total changes after a payment, so an older printout is not valid. */
  revision: number;
}

/** Fields that only apply to one service. They are null for the others, so screens hide them. */
type ServiceFields =
  | {
      service: 'Tattoo';
      set: null;
      /** Null until the artist or an admin fills them in. A booked lead can already have them. */
      tattooDetails: TattooDetails | null;
    }
  | {
      service: 'Removal';
      /** The sitting: "Set 01", "Set 02" and so on. Null until the first one is booked. */
      set: RemovalSet | null;
      /** Every finished sitting, in order. The next one is added to the same lead. */
      sittings: Sitting[];
      tattooDetails: null;
    }
  | {
      service: 'Piercing' | 'Academy' | 'Birthday';
      set: null;
      tattooDetails: null;
    };

/** One line in a lead's follow-up record. Nobody can edit or remove one. */
export interface FollowUpRecord {
  /** The moment it was saved, as an ISO time. Never typed in. */
  at: string;
  /** Who was logged in */
  by: string;
  /** True for a call from Log call. False when the follow-up was changed some other way. */
  call: boolean;
  /** The outcome of the call, or what was changed */
  what: string;
  note: string;
  /** The follow-up date this call or change was for */
  due: IsoDate | null;
  next: IsoDate | null;
  /** Taken back with Undo. The line stays. */
  undone?: true;
}

export const CLIENT_TYPES = ['New client', 'Existing client'] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

interface LeadBase {
  /** CBE-TAT-0001 for Coimbatore's first tattoo: BRANCH_CODES, then SERVICE_CODES */
  leadId: string;
  /** The admin who takes the calls */
  executive: string;
  date: IsoDate;
  customerName: string;
  /** What the executive was told. Someone from before the CRM is an existing client too. Missing on
      leads saved before it was asked: clientTypeOf in clients/people.ts works those out. */
  clientType?: ClientType;
  mobile: string;
  whatsapp: string;
  /** Missing on leads saved before it was asked. */
  city?: string;
  /** All 12 digits without spaces, or empty. Sensitive: the backend must encrypt it, and lists,
      reports and downloads must not show it. */
  aadhaarNumber: string;
  /** Where they heard of the studio, also when they walked in. */
  source: Source;
  /** They came to the studio without enquiring first, so there is no budget, wished day or call to
      make. Missing on leads saved before it was asked. */
  directVisit?: boolean;
  /** Rupees */
  budget: number;
  /** The day the customer asked for in the enquiry. appointmentDate is the booked one. Missing on older leads. */
  preferredDate?: IsoDate | null;
  /** The next call. Null once booked: from then on the appointment date counts. */
  followUpDate: IsoDate | null;
  /** Every follow-up date the lead was given, in the order they were set. Only keepFollowUps in
      leads/workflow.ts adds to it. Missing on leads saved before it was kept. */
  followUpDates?: IsoDate[];
  /** Every call and every change to the follow-up. Only LeadsContext adds to it. */
  callLog?: FollowUpRecord[];
  leadStatus: LeadStatus;
  bookingStatus: BookingStatus;
  /** The day the lead was converted, which is the day the advance came. Null until then. */
  bookingConfirmedDate: IsoDate | null;
  /** The day the customer is booked to come in. Null until it is fixed. */
  appointmentDate: IsoDate | null;
  /** 16:30. Missing on leads saved before times were added, and null when no time is fixed. */
  appointmentTime?: string | null;
  /** The day the work was done. When a later service leaves a balance, the booking goes back to
      Advance Received but keeps this date. */
  bookingCompletedDate: IsoDate | null;
  remarks: string;
  /** Empty until one is chosen. That artist then sees the booking in their own login. */
  artist: string;
  /** 1 to 5, once the work is completed */
  starRating: number | null;
  occupation: Occupation | null;
  /** The final amount told to the customer, in rupees. Known once the appointment is booked.
      A lead with a bill always has the bill's total here. */
  actualBudget: number | null;
  /** What the client said about posting. Null until they are asked. */
  postStatus: PostStatus | null;
  /** The day the post should go on Instagram and Facebook */
  igFbPostDate: IsoDate | null;
  /** The day the video should go on YouTube */
  ytPostDate: IsoDate | null;
  /** The day it should go on the studio's main page */
  mainPageDate: IsoDate | null;
  /** Whether the post was shared with the client ("Clients" in the sheet) */
  clientPostShared: boolean;
  /** Whether the work really went on social media. The post dates above are only the plan. */
  postUploaded: boolean;
  /** Null until one is saved on the billing page. */
  bill: Bill | null;
  branch: Branch;
  /** The branch's running count of this service, shown as CBE-1251. A removal is one, however many sets it
      takes. Null until the booking is completed. Only assignActualIds in utils/leads.ts sets it, so no two leads of a service share one in a branch. */
  actualId: number | null;
  /** The same kind of number for each service added on the bill, in the order of its lines. */
  addedIds?: AddedId[];
  lastUpdated: IsoDate;
}

export type Lead = LeadBase & ServiceFields;
