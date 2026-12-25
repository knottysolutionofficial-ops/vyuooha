import {
  INTEREST_LEVELS,
  OCCUPATIONS,
  PAYMENT_METHODS,
  POST_STATUSES,
  SETS,
  type BookingStatus,
  type Branch,
  type Lead,
  type LeadStatus,
  type PostStatus,
  type RemovalSet,
  type Service,
  type Source,
  type TattooDetails,
} from '../types/lead';
import { isBooked, settle } from '../leads/workflow';
import { addDays, toIsoDate } from '../utils/dates';
import { ARTISTS_IN, EXECUTIVES } from './staff';

/** Lead status, booking status, and follow-up day counted from today. Oldest lead first.
    `settle` turns Completed into Post Pending where the post is not finished. */
type Stage = readonly [LeadStatus, BookingStatus, number | null];

const STAGES: readonly Stage[] = [
  ['Completed', 'Completed', null],
  ['Completed', 'Completed', null],
  ['Lost', 'Cancelled', null],
  ['Completed', 'Completed', null],
  ['Completed', 'Completed', null],
  ['Lost', 'Pending', -20],
  ['Completed', 'Completed', null],
  ['Appointment Booked', 'Advance Received', 3],
  ['Completed', 'Completed', null],
  ['Follow-up 3', 'Pending', -4],
  ['Appointment Booked', 'Advance Received', 0],
  ['Completed', 'Completed', null],
  ['Appointment Booked', 'Advance Received', 5],
  ['Follow-up 3', 'Pending', 0],
  ['Appointment Booked', 'Advance Received', 2],
  ['Lost', 'Pending', -9],
  ['Follow-up 2', 'Pending', -2],
  ['Follow-up 3', 'Pending', 1],
  ['Completed', 'Completed', null],
  ['Not Answered', 'Pending', -3],
  ['Appointment Booked', 'Advance Received', 4],
  ['Follow-up 2', 'Pending', 0],
  ['Follow-up 3', 'Pending', 1],
  ['Follow-up 3', 'Pending', 0],
  ['Follow-up 1', 'Pending', -1],
  ['Follow-up 2', 'Pending', 3],
  ['Appointment Booked', 'Advance Received', 6],
  ['Follow-up 1', 'Pending', 0],
  ['Not Answered', 'Pending', 0],
  ['Follow-up 3', 'Pending', 2],
  ['Contacted', 'Pending', -1],
  ['Follow-up 1', 'Pending', 2],
  ['Contacted', 'Pending', 0],
  ['Contacted', 'Pending', 1],
  ['New', 'Pending', 0],
  ['New', 'Pending', 1],
  ['Contacted', 'Pending', 2],
  ['New', 'Pending', 1],
  ['New', 'Pending', 2],
  ['New', 'Pending', 1],
];

const CUSTOMERS = [
  'Arun Kumar', 'Divya R', 'Karthik S', 'Meena Lakshmi', 'Praveen Raj',
  'Nithya V', 'Suresh Babu', 'Harini M', 'Vignesh P', 'Anitha K',
  'Manoj Prabhu', 'Swathi N', 'Dinesh T', 'Keerthana J', 'Ramesh G',
  'Pooja S', 'Gokul Krishnan', 'Janani B', 'Ashwin R', 'Revathi D',
  'Santhosh M', 'Deepika A', 'Naveen C', 'Sangeetha P', 'Bharath V',
  'Kavya L', 'Mohan Raj', 'Yamini K', 'Ajith S', 'Preethi G',
  'Hari Prasad', 'Sowmya T', 'Vimal N', 'Abinaya R', 'Saravanan E',
  'Lavanya M', 'Kishore B', 'Ramya S', 'Tamil Selvan', 'Monisha V',
] as const;

const SOURCE_CYCLE: readonly Source[] = [
  'Instagram', 'Google', 'Instagram', 'WhatsApp', 'Walk-in', 'Instagram', 'Google',
];
const SERVICE_CYCLE: readonly Service[] = [
  'Tattoo', 'Tattoo', 'Piercing', 'Tattoo', 'Removal', 'Tattoo', 'Tattoo', 'Piercing',
];
/** By position in STAGES: leads for the less common services. */
const OTHER_SERVICES: Partial<Record<number, Service>> = {
  34: 'Birthday',
  36: 'Removal',
  39: 'Academy',
};
const BUDGETS: Record<Service, readonly number[]> = {
  Tattoo: [3500, 6000, 12000, 8500],
  Removal: [5000, 9000],
  Piercing: [800, 1500],
  Academy: [25000],
  Birthday: [2000],
};
const REMARKS: Record<Service, string> = {
  Tattoo: 'Shared a reference image',
  Removal: 'Asked how many sessions are needed',
  Piercing: 'Asked about aftercare',
  Academy: 'Asked about course dates',
  Birthday: 'Asked about a birthday offer',
};

const TATTOO_DESIGNS: readonly Omit<TattooDetails, 'artist' | 'date'>[] = [
  { tattooType: 'Lettering', designDescription: 'Name in script', bodyPlacement: 'Forearm', size: '4 x 2 in' },
  { tattooType: 'Mandala', designDescription: 'Dotwork mandala', bodyPlacement: 'Upper arm', size: '6 x 6 in' },
  { tattooType: 'Portrait', designDescription: 'Portrait from a photo', bodyPlacement: 'Chest', size: '7 x 5 in' },
];

/** By position in STAGES: the sitting each removal lead has reached. */
const SITTINGS: Partial<Record<number, RemovalSet>> = {
  4: 'Set 03',
  12: 'Set 02',
  20: 'Set 01',
};

/** By position in STAGES: the post day for each completed tattoo, counted from today. */
const POST_DAYS: Partial<Record<number, number>> = { 0: -20, 1: -12, 3: -4, 6: 0, 8: 0, 11: 3 };

function cycle<T>(items: readonly T[], index: number): T {
  const item = items[index % items.length];
  if (item === undefined) throw new Error('Cannot cycle through an empty list');
  return item;
}

/** What sets one fake lead apart. Days are counted from today, so the past is negative. */
interface Seed {
  index: number;
  customerName: string;
  mobile: string;
  /** Days since the enquiry */
  age: number;
  service: Service;
  source: Source;
  leadStatus: LeadStatus;
  bookingStatus: BookingStatus;
  followUpDay: number | null;
  confirmedDay: number | null;
  appointmentDay: number | null;
  completedDay: number | null;
  postStatus: PostStatus | null;
  postDay: number | null;
  set: RemovalSet | null;
  actualBudget: number;
}

/** The 40 latest leads, one a day, with every stage in them. */
function recentSeeds(): Seed[] {
  return STAGES.map(([leadStatus, bookingStatus, followUpDay], index) => {
    const age = STAGES.length - 1 - index;
    const service = OTHER_SERVICES[index] ?? cycle(SERVICE_CYCLE, index);
    const postDay = POST_DAYS[index];
    return {
      index,
      customerName: cycle(CUSTOMERS, index),
      mobile: `90000 ${String(index + 1).padStart(5, '0')}`,
      age,
      service,
      source: cycle(SOURCE_CYCLE, index),
      leadStatus,
      bookingStatus,
      followUpDay,
      confirmedDay: isBooked(bookingStatus) ? cycle([2, 6, 4, 1], index) - age : null,
      appointmentDay:
        bookingStatus === 'Completed'
          ? 7 - age
          : leadStatus === 'Appointment Booked'
            ? followUpDay
            : null,
      completedDay: bookingStatus === 'Completed' ? 7 - age : null,
      postStatus: postDay === undefined ? null : 'With Face',
      postDay: postDay ?? null,
      set: SITTINGS[index] ?? null,
      actualBudget: cycle(BUDGETS[service], index) + 500,
    };
  });
}

const PAST_COUNT = 48;
const PAST_NAMES = [
  'Aakash', 'Bhavani', 'Chandru', 'Deepa', 'Eswaran', 'Fathima',
  'Ganesh', 'Hema', 'Indhu', 'Jeeva', 'Kamala', 'Logesh',
] as const;
const PAST_SOURCES: readonly Source[] = [
  'Meta', 'Google', 'Referral', 'Meta', 'Walk-in', 'WhatsApp', 'Meta', 'YouTube', 'Facebook',
];
/** Days each executive usually takes to get an advance, so the delivery report has a spread. */
const CONFIRM_DAYS: Record<string, readonly number[]> = {
  'Executive Coimbatore': [2, 5, 9, 1],
  'Executive Coimbatore SPL': [0, 3, 6],
  'Executive Ramnad': [1, 4, 12],
};

/** Finished leads from the last 11 weeks, so reports have an earlier month to compare with. */
function pastSeeds(): Seed[] {
  return Array.from({ length: PAST_COUNT }, (_, index) => {
    const age = 1 + Math.floor(index * 1.6);
    const service = cycle(SERVICE_CYCLE, index);
    const lost = index % 8 === 6;
    const usual = cycle(CONFIRM_DAYS[executiveFor(index)] ?? [3], index);
    const confirmedDay = lost ? null : Math.min(usual - age, 0);
    const completedDay =
      confirmedDay === null ? null : Math.min(confirmedDay + cycle([0, 2, 4], index), 0);
    const postStatus = lost ? null : cycle(POST_STATUSES, index);
    const postDay =
      completedDay === null || postStatus === "Don't Post" || completedDay + 3 >= 0
        ? null
        : completedDay + 3;
    return {
      index,
      customerName: `${cycle(PAST_NAMES, index)} ${'ABCD'.charAt(Math.floor(index / 12))}`,
      mobile: `90000 ${10001 + index}`,
      age,
      service,
      source: cycle(PAST_SOURCES, index),
      leadStatus: lost ? 'Lost' : 'Completed',
      bookingStatus: lost ? 'Cancelled' : 'Completed',
      followUpDay: null,
      confirmedDay,
      appointmentDay: completedDay,
      completedDay,
      postStatus,
      postDay,
      set: service === 'Removal' && !lost ? 'Set 01' : null,
      actualBudget: cycle(BUDGETS[service], index) + cycle([0, 500, -200], index),
    };
  });
}

/** The sets a removal lead has finished, three days apart. A set that is only booked is left out. */
function finishedSets({ set, completedDay, age }: Seed): { set: RemovalSet; day: number }[] {
  if (!set) return [];
  const reached = SETS.indexOf(set);
  const last = completedDay ?? -1;
  return SETS.slice(0, completedDay === null ? reached : reached + 1).map((item, index, all) => ({
    set: item,
    day: Math.max(last - (all.length - 1 - index) * 3, -age),
  }));
}

const branchFor = (index: number): Branch => (index % 5 < 3 ? 'Coimbatore' : 'Ramanathapuram');
const executiveFor = (index: number) => cycle(EXECUTIVES[branchFor(index)], index);

/** Fake leads dated relative to `today`, so there are always follow-ups due and overdue. */
export function createMockLeads(today: Date): Lead[] {
  const day = (offset: number) => toIsoDate(addDays(today, offset));
  const seeds = [...recentSeeds(), ...pastSeeds()].sort((a, b) => b.age - a.age);

  const leads = seeds.map((seed, position): Lead => {
    const { index, age, service, leadStatus, bookingStatus, mobile, postDay } = seed;
    const branch = branchFor(index);
    const budget = cycle(BUDGETS[service], index);
    const completed = bookingStatus === 'Completed';
    const booked = isBooked(bookingStatus);
    const completedDate = seed.completedDay === null ? null : day(seed.completedDay);
    const artist = cycle(ARTISTS_IN[branch], index);

    const base = {
      leadId: `LD-${String(position + 1).padStart(4, '0')}`,
      executive: executiveFor(index),
      date: day(-age),
      customerName: seed.customerName,
      mobile,
      whatsapp: mobile,
      aadhaarNumber: '',
      source: seed.source,
      budget,
      followUpDate: seed.followUpDay === null ? null : day(seed.followUpDay),
      interest: cycle(INTEREST_LEVELS, index),
      leadStatus,
      bookingStatus,
      bookingConfirmedDate: seed.confirmedDay === null ? null : day(seed.confirmedDay),
      appointmentDate: seed.appointmentDay === null ? null : day(seed.appointmentDay),
      bookingCompletedDate: completedDate,
      remarks: REMARKS[service],
      artist,
      starRating: completed ? 4 + (index % 2) : null,
      occupation: cycle(OCCUPATIONS, index),
      actualBudget: booked ? seed.actualBudget : null,
      postStatus: seed.postStatus,
      igFbPostDate: postDay === null ? null : day(postDay),
      ytPostDate: null,
      mainPageDate: null,
      clientPostShared: postDay !== null && postDay < 0,
      postUploaded: postDay !== null && postDay < 0,
      bill: booked
        ? {
            items: [
              {
                description: seed.set ? `${service}, ${seed.set}` : service,
                date: completedDate ?? day(seed.appointmentDay ?? 0),
                price: seed.actualBudget,
                discount: 0,
              },
            ],
            offerPercent: 0,
            payments: [
              {
                date: completedDate ?? day(seed.confirmedDay ?? 0),
                // Booked leads have paid about a third in advance
                amount: completed ? seed.actualBudget : Math.ceil(seed.actualBudget / 300) * 100,
                method: cycle(PAYMENT_METHODS, index),
              },
            ],
            revision: 1,
          }
        : null,
      branch,
      lastUpdated: day(-Math.min(age, index % 4)),
    };

    switch (service) {
      case 'Tattoo':
        return {
          ...base,
          service,
          set: null,
          actualId: null, // given by assignActualIds
          tattooDetails: completedDate
            ? { ...cycle(TATTOO_DESIGNS, index), artist, date: completedDate }
            : null,
        };
      case 'Removal':
        return {
          ...base,
          service,
          set: seed.set,
          sittings: finishedSets(seed).map((sitting) => ({
            set: sitting.set,
            date: day(sitting.day),
            artist,
          })),
          actualId: null,
          tattooDetails: null,
        };
      case 'Piercing':
      case 'Academy':
      case 'Birthday':
        return { ...base, service, set: null, actualId: null, tattooDetails: null };
    }
  });
  return leads.map(settle);
}
