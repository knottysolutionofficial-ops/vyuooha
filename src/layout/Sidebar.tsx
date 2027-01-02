import { NavLink } from 'react-router-dom';
import { useWaitingRequests } from '../attendance/useStaff';
import { can, type Area } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { clientsIn } from '../clients/people';
import { Icon, type IconName } from '../components/Icon';
import { Logo } from '../components/Logo';
import { useLeads } from '../leads/LeadsContext';
import { toBuy } from '../stock/stock';
import { useStock } from '../stock/StockContext';
import { BRANCHES, type BranchFilter, type Lead } from '../types/lead';
import { filterByBranch, getDashboardStats, type DashboardStats } from '../utils/leads';
import { useToday } from '../utils/useToday';

type Group = 'Main' | 'Operations' | 'My work' | 'Admin';
const GROUPS: readonly Group[] = ['Main', 'Operations', 'My work', 'Admin'];

interface NavItem {
  label: string;
  group: Group;
  icon: IconName;
  to: string;
  /** Left out for a page that everyone has. */
  area?: Area;
  /** Work waiting on that page. */
  waiting?: (stats: DashboardStats, others: { leaveRequests: number; toBuy: number }) => number;
  /** How much of that is late. */
  missed?: (stats: DashboardStats) => number;
  /** Everyone on that page, when nothing there is waiting. */
  total?: (leads: readonly Lead[]) => number;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Dashboard', group: 'Main', icon: 'dashboard', to: '/dashboard' },
  { label: 'My bookings', group: 'Main', icon: 'bookings', to: '/my-bookings', area: 'artist' },
  { label: 'Leads', group: 'Main', icon: 'leads', to: '/leads', area: 'work' },
  {
    label: 'Follow-ups',
    group: 'Main',
    icon: 'followUps',
    to: '/follow-ups',
    area: 'work',
    waiting: (stats) => stats.overdue + stats.dueToday,
    missed: (stats) => stats.overdue,
  },
  {
    label: 'Appointments',
    group: 'Main',
    icon: 'bookings',
    to: '/appointments',
    area: 'work',
    waiting: (stats) => stats.appointmentsDue,
    missed: (stats) => stats.appointmentsMissed,
  },
  {
    label: 'Billing and Payments',
    group: 'Operations',
    icon: 'bill',
    to: '/billing',
    area: 'work',
    waiting: (stats) => stats.balancesDue,
    missed: (stats) => stats.balancesDue,
  },
  {
    label: 'Inventory and expenses',
    group: 'Operations',
    icon: 'stock',
    to: '/stock',
    area: 'work',
    waiting: (_, others) => others.toBuy,
  },
  { label: 'Price calculator', group: 'Operations', icon: 'calculator', to: '/prices', area: 'work' },
  {
    label: 'Posts',
    group: 'Operations',
    icon: 'posts',
    to: '/posts',
    area: 'posts',
    waiting: (stats) => stats.postsToDo,
    missed: (stats) => stats.postsLate,
  },
  {
    label: 'Clients',
    group: 'Main',
    icon: 'clients',
    to: '/clients',
    area: 'work',
    total: (leads) => clientsIn(leads).length,
  },
  { label: 'My performance', group: 'My work', icon: 'star', to: '/my-performance', area: 'own' },
  { label: 'My attendance', group: 'My work', icon: 'attendance', to: '/my-attendance', area: 'attend' },
  {
    label: 'Staff attendance',
    group: 'Admin',
    icon: 'attendance',
    to: '/attendance',
    area: 'manage',
    waiting: (_, { leaveRequests }) => leaveRequests,
  },
  { label: 'Reports', group: 'Admin', icon: 'reports', to: '/reports', area: 'manage' },
  { label: 'Backup', group: 'Admin', icon: 'backup', to: '/backup', area: 'manage' },
  { label: 'Users', group: 'Admin', icon: 'users', to: '/users', area: 'users' },
];

/** The small label above a page's title. */
export const groupOf = (pathname: string) =>
  NAV_ITEMS.find(({ to }) => pathname === to || pathname.startsWith(`${to}/`))?.group;

interface SidebarProps {
  branch: BranchFilter;
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ branch, open, onClose }: SidebarProps) {
  const { leads } = useLeads();
  const me = useSignedInUser();
  const inBranch = filterByBranch(leads, branch);
  const stats = getDashboardStats(inBranch, useToday());
  const leaveRequests = useWaitingRequests();
  const book = useStock();
  const others = {
    leaveRequests,
    toBuy: BRANCHES.filter((item) => branch === 'All' || item === branch).reduce(
      (sum, item) => sum + toBuy(book, item).length,
      0,
    ),
  };

  return (
    <aside id="sidebar" className={open ? 'sidebar sidebar-open' : 'sidebar'} data-lenis-prevent>
      <div className="sidebar-top">
        <Logo width={130} />
        <button type="button" className="icon-button mobile-only" aria-label="Close menu" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <nav aria-label="Main">
        {GROUPS.map((group) => ({
          group,
          items: NAV_ITEMS.filter((item) => item.group === group && (!item.area || can(me, item.area))),
        })).map(
          ({ group, items }) =>
            items.length > 0 && (
              <section key={group} aria-label={group}>
                <h2 className="nav-heading">{group}</h2>
                <ul>
                  {items.map((item) => {
                    const count = item.waiting?.(stats, others) ?? item.total?.(inBranch) ?? 0;
                    const missed = item.missed?.(stats) ?? 0;
                    return (
                      <li key={item.label}>
                        <NavLink
                          to={item.to}
                          className="nav-item"
                          aria-label={
                            count > 0
                              ? `${item.label}, ${count} ${item.waiting ? 'waiting' : 'in total'}${missed > 0 ? `, ${missed} missed` : ''}`
                              : undefined
                          }
                          onClick={onClose}
                        >
                          <Icon name={item.icon} size={18} />
                          {item.label}
                          {count > 0 && (
                            <span className={missed > 0 ? 'nav-count nav-missed' : 'nav-count'}>{count}</span>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ),
        )}
      </nav>
      <p className="sidebar-user">
        <span className="avatar" aria-hidden="true">
          {me.name.charAt(0).toUpperCase()}
        </span>
        <span>
          {me.name}
          {me.name !== me.role && <span>{me.role}</span>}
        </span>
      </p>
    </aside>
  );
}
