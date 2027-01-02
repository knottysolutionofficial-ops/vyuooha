import { useWaitingRequests } from '../attendance/useStaff';
import { can, type Area } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import type { IconName } from '../components/Icon';
import { useLeads } from '../leads/LeadsContext';
import { jobsToRecord, toBuy } from '../stock/stock';
import { useStock } from '../stock/StockContext';
import { BRANCHES, type BranchFilter } from '../types/lead';
import { filterByBranch, getDashboardStats, type DashboardStats } from '../utils/leads';
import { useToday } from '../utils/useToday';

type Group = 'Main' | 'Operations' | 'My work' | 'Admin';
const GROUPS: readonly Group[] = ['Main', 'Operations', 'My work', 'Admin'];

interface Others {
  leaveRequests: number;
  toBuy: number;
  toRecord: number;
}

interface Page {
  label: string;
  to: string;
  /** Left out for a page that everyone has. */
  area?: Area;
  /** Work waiting on that page. */
  waiting?: (stats: DashboardStats, others: Others) => number;
  /** How much of that is late. */
  missed?: (stats: DashboardStats) => number;
}

interface MenuItem {
  label: string;
  group: Group;
  icon: IconName;
  /** The small label above the title, when it is not the group. */
  heading?: string;
  /** The first one opens from the menu. Several are linked at the top of each other. */
  pages: readonly Page[];
}

const MENU: readonly MenuItem[] = [
  { label: 'Dashboard', group: 'Main', icon: 'dashboard', pages: [{ label: 'Dashboard', to: '/dashboard' }] },
  {
    label: 'My bookings',
    group: 'Main',
    icon: 'bookings',
    pages: [{ label: 'My bookings', to: '/my-bookings', area: 'artist' }],
  },
  {
    label: 'Enquiries',
    group: 'Main',
    icon: 'enquiries',
    pages: [
      { label: 'All enquiries', to: '/leads', area: 'work' },
      {
        label: 'Follow-ups',
        to: '/follow-ups',
        area: 'work',
        waiting: (stats) => stats.overdue + stats.dueToday,
        missed: (stats) => stats.overdue,
      },
    ],
  },
  {
    label: 'Appointments',
    group: 'Main',
    icon: 'bookings',
    pages: [
      {
        label: 'Appointments',
        to: '/appointments',
        area: 'work',
        waiting: (stats) => stats.appointmentsDue,
        missed: (stats) => stats.appointmentsMissed,
      },
    ],
  },
  {
    label: 'Customers',
    group: 'Main',
    icon: 'leads',
    pages: [
      { label: 'All customers', to: '/clients', area: 'work' },
      {
        label: 'Posts',
        to: '/posts',
        area: 'posts',
        waiting: (stats) => stats.postsToDo,
        missed: (stats) => stats.postsLate,
      },
    ],
  },
  {
    label: 'Billing',
    group: 'Operations',
    icon: 'bill',
    pages: [
      {
        label: 'Billing',
        to: '/billing',
        area: 'work',
        waiting: (stats) => stats.balancesDue,
        missed: (stats) => stats.balancesDue,
      },
      { label: 'Price calculator', to: '/prices', area: 'work' },
    ],
  },
  {
    label: 'Inventory',
    group: 'Operations',
    icon: 'stock',
    heading: 'Purchase & inventory',
    pages: [
      { label: 'Items', to: '/stock', area: 'work', waiting: (_, others) => others.toBuy },
      { label: 'Used for work', to: '/stock?view=work', area: 'work', waiting: (_, others) => others.toRecord },
      { label: 'History', to: '/stock?view=history', area: 'work' },
    ],
  },
  {
    label: 'Purchases',
    group: 'Operations',
    icon: 'purchases',
    heading: 'Purchase & inventory',
    pages: [{ label: 'Purchases', to: '/purchases', area: 'work' }],
  },
  {
    label: 'My performance',
    group: 'My work',
    icon: 'star',
    pages: [{ label: 'My performance', to: '/my-performance', area: 'own' }],
  },
  {
    label: 'My attendance',
    group: 'My work',
    icon: 'attendance',
    pages: [{ label: 'My attendance', to: '/my-attendance', area: 'attend' }],
  },
  {
    label: 'Staff & Artists',
    group: 'Admin',
    icon: 'users',
    pages: [
      {
        label: 'Attendance',
        to: '/attendance',
        area: 'manage',
        waiting: (_, { leaveRequests }) => leaveRequests,
      },
    ],
  },
  { label: 'Reports', group: 'Admin', icon: 'reports', pages: [{ label: 'Reports', to: '/reports', area: 'manage' }] },
  {
    label: 'Settings',
    group: 'Admin',
    icon: 'settings',
    pages: [
      { label: 'Users', to: '/users', area: 'users' },
      { label: 'Backup', to: '/backup', area: 'manage' },
    ],
  },
];

const pathOf = (to: string) => to.split('?')[0] ?? to;
const viewOf = (search: string) => new URLSearchParams(search).get('view');

/** True on the page itself and on everything below it, such as one lead. */
const isIn = (pathname: string, { to }: { to: string }) => pathname === pathOf(to) || pathname.startsWith(`${pathOf(to)}/`);

/** What a screen reader says for a link with a count. */
export const spoken = ({ label, count, missed }: { label: string; count: number; missed: number }) =>
  count > 0 ? `${label}, ${count} waiting${missed > 0 ? `, ${missed} missed` : ''}` : undefined;

/** The menu of the signed-in person, with the work that waits on each page. */
export function useMenu(branch: BranchFilter, pathname: string) {
  const { leads } = useLeads();
  const me = useSignedInUser();
  const stats = getDashboardStats(filterByBranch(leads, branch), useToday());
  const leaveRequests = useWaitingRequests();
  const book = useStock();
  const branches = BRANCHES.filter((item) => branch === 'All' || item === branch);
  const sum = (count: (item: (typeof BRANCHES)[number]) => number) =>
    branches.reduce((total, item) => total + count(item), 0);
  const others: Others = {
    leaveRequests,
    toBuy: sum((item) => toBuy(book, item).length),
    toRecord: sum((item) => jobsToRecord(leads, book, item).length),
  };

  const items = MENU.flatMap(({ pages, ...item }) => {
    const mine = pages
      .filter(({ area }) => !area || can(me, area))
      .map((page) => ({
        ...page,
        count: page.waiting?.(stats, others) ?? 0,
        missed: page.missed?.(stats) ?? 0,
      }));
    const [first] = mine;
    if (!first) return [];
    // Items to write down are shown on the page only, so the number in the menu is what runs low
    const counted = item.label === 'Inventory' ? [first] : mine;
    return [
      {
        ...item,
        pages: mine,
        to: first.to,
        current: mine.some((page) => isIn(pathname, page)),
        count: counted.reduce((total, page) => total + page.count, 0),
        missed: counted.reduce((total, page) => total + page.missed, 0),
      },
    ];
  });
  return {
    groups: GROUPS.map((group) => ({ group, items: items.filter((item) => item.group === group) })),
    current: items.find((item) => item.current),
  };
}

/** Whether a link at the top of a page is the one that is open. */
export function isOpen(to: string, pathname: string, search: string) {
  const asked = viewOf(to.split('?')[1] ?? '');
  if (pathname !== pathOf(to)) return false;
  // Only the inventory has several links to one address. Others use the view for their own lists
  return pathname !== '/stock' || asked === viewOf(search);
}
