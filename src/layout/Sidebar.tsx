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

interface NavItem {
  label: string;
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
  { label: 'Dashboard', icon: 'dashboard', to: '/dashboard' },
  { label: 'My bookings', icon: 'bookings', to: '/my-bookings', area: 'artist' },
  { label: 'Leads', icon: 'leads', to: '/leads', area: 'work' },
  {
    label: 'Follow-ups',
    icon: 'followUps',
    to: '/follow-ups',
    area: 'work',
    waiting: (stats) => stats.overdue + stats.dueToday,
    missed: (stats) => stats.overdue,
  },
  {
    label: 'Appointments',
    icon: 'bookings',
    to: '/appointments',
    area: 'work',
    waiting: (stats) => stats.appointmentsDue,
    missed: (stats) => stats.appointmentsMissed,
  },
  {
    label: 'Billing and Payments',
    icon: 'bill',
    to: '/billing',
    area: 'work',
    waiting: (stats) => stats.balancesDue,
    missed: (stats) => stats.balancesDue,
  },
  { label: 'Inventory and expenses', icon: 'stock', to: '/stock', area: 'work', waiting: (_, others) => others.toBuy },
  { label: 'Price calculator', icon: 'calculator', to: '/prices', area: 'work' },
  {
    label: 'Posts',
    icon: 'posts',
    to: '/posts',
    area: 'posts',
    waiting: (stats) => stats.postsToDo,
    missed: (stats) => stats.postsLate,
  },
  {
    label: 'Clients',
    icon: 'clients',
    to: '/clients',
    area: 'work',
    total: (leads) => clientsIn(leads).length,
  },
  { label: 'My performance', icon: 'star', to: '/my-performance', area: 'own' },
  { label: 'My attendance', icon: 'attendance', to: '/my-attendance', area: 'attend' },
  { label: 'Staff attendance', icon: 'attendance', to: '/attendance', area: 'manage', waiting: (_, { leaveRequests }) => leaveRequests },
  { label: 'Reports', icon: 'reports', to: '/reports', area: 'manage' },
  { label: 'Backup', icon: 'backup', to: '/backup', area: 'manage' },
  { label: 'Users', icon: 'users', to: '/users', area: 'users' },
];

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
    <aside
      id="sidebar"
      className={open ? 'sidebar sidebar-open' : 'sidebar'}
      data-lenis-prevent
    >
      <div className="sidebar-top">
        <Logo width={130} />
        <button
          type="button"
          className="icon-button mobile-only"
          aria-label="Close menu"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <nav aria-label="Main">
        <ul>
          {NAV_ITEMS.filter(({ area }) => !area || can(me, area)).map((item) => {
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
      </nav>
    </aside>
  );
}
