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
  'Removal existing',
] as const;
/** How likely the lead is to book. The enquiry form calls this "Lead Status". */
export const INTEREST_LEVELS = ['Hot', 'Warm', 'Cold'] as const;
export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Follow-up 1',
  'Follow-up 2',
  'Follow-up 3',
  'Appointment Booked',
  'Completed',
  'Lost',
  'Not Answered',
] as const;
export const BOOKING_STATUSES = [
  'Pending',
  'Advance Received',
  'Confirmed',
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
export const BRANCHES = ['Coimbatore', 'Ramanathapuram'] as const;

/** Put before a tattoo number, because each branch keeps its own count. */
export const BRANCH_CODES = { Coimbatore: 'CBE', Ramanathapuram: 'RMD' } as const;

export type Source = (typeof SOURCES)[number];
export type Service = (typeof SERVICES)[number];
export type InterestLevel = (typeof INTEREST_LEVELS)[number];
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type Occupation = (typeof OCCUPATIONS)[number];
export type RemovalSet = (typeof SETS)[number];
export type PostStatus = (typeof POST_STATUSES)[number];
export type Branch = (typeof BRANCHES)[number];
export type BranchFilter = 'All' | Branch;

/** Calendar date as YYYY-MM-DD. */
export type IsoDate = string;

/** Placeholder fields for the section that replaces the paper form. The studio will supply the real ones. */
export interface TattooDetails {
  tattooType: string;
  designDescription: string;
  bodyPlacement: string;
  size: string;
  artist: string;
  date: IsoDate;
}

/** Fields that only apply to one service. They are null for the others, so screens hide them. */
type ServiceFields =
  | {
      service: 'Tattoo';
      set: null;
      /** The branch's running count of tattoos done, shown as CBE-1251. Null until the lead is completed,
          and while the branch's last number on paper is unknown. Only assignActualIds in utils/leads.ts sets it, so no two leads in a branch share a number. */
      actualId: number | null;
      /** Null until the lead is completed. */
      tattooDetails: TattooDetails | null;
    }
  | {
      service: 'Removal' | 'Removal existing';
      /** The sitting: "Set 01", "Set 02" and so on. Null until the first one is booked. */
      set: RemovalSet | null;
      actualId: null;
      tattooDetails: null;
    }
  | {
      service: 'Piercing' | 'Academy' | 'Birthday';
      set: null;
      actualId: null;
      tattooDetails: null;
    };

interface LeadBase {
  /** LD-0001 */
  leadId: string;
  executive: string;
  date: IsoDate;
  customerName: string;
  mobile: string;
  whatsapp: string;
  /** All 12 digits without spaces, or empty. Sensitive: the backend must encrypt it, and lists,
      reports and downloads must not show it. */
  aadhaarNumber: string;
  source: Source;
  /** Rupees */
  budget: number;
  followUpDate: IsoDate | null;
  interest: InterestLevel | null;
  leadStatus: LeadStatus;
  bookingStatus: BookingStatus;
  /** The day the lead was converted. Only for Confirmed and Completed bookings. */
  bookingConfirmedDate: IsoDate | null;
  /** The day the customer is booked to come in. Null until it is fixed. */
  appointmentDate: IsoDate | null;
  bookingCompletedDate: IsoDate | null;
  remarks: string;
  /** Empty until one is chosen */
  artist: string;
  /** 1 to 5, once the work is completed */
  starRating: number | null;
  occupation: Occupation | null;
  /** The final amount told to the customer, in rupees. Known once the booking is confirmed. */
  actualBudget: number | null;
  postStatus: PostStatus | null;
  /** The day the post should go on Instagram and Facebook */
  igFbPostDate: IsoDate | null;
  /** The day the video should go on YouTube */
  ytPostDate: IsoDate | null;
  /** The day it should go on the studio's main page */
  mainPageDate: IsoDate | null;
  /** Whether the post was shared with the client ("Clients" in the sheet) */
  clientPostShared: boolean;
  branch: Branch;
  lastUpdated: IsoDate;
}

export type Lead = LeadBase & ServiceFields;
