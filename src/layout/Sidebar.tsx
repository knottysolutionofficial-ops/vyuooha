import { NavLink } from 'react-router-dom';
import { can, type Area } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Icon, type IconName } from '../components/Icon';
import { Logo } from '../components/Logo';
import { useLeads } from '../leads/LeadsContext';
import type { BranchFilter } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { filterByBranch, getDashboardStats, type DashboardStats } from '../utils/leads';

interface NavItem {
  label: string;
  icon: IconName;
  to: string;
  area: Area;
  /** Work waiting on that page. */
  waiting?: (stats: DashboardStats) => number;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'My bookings', icon: 'bookings', to: '/my-bookings', area: 'artist' },
  { label: 'Dashboard', icon: 'dashboard', to: '/dashboard', area: 'work' },
  { label: 'Leads', icon: 'leads', to: '/leads', area: 'work' },
  {
    label: 'Follow-ups',
    icon: 'followUps',
    to: '/follow-ups',
    area: 'work',
    waiting: (stats) => stats.overdue + stats.dueToday,
  },
  {
    label: 'Bookings',
    icon: 'bookings',
    to: '/bookings',
    area: 'work',
    waiting: (stats) => stats.appointmentsDue,
  },
  {
    label: 'Posts',
    icon: 'posts',
    to: '/posts',
    area: 'posts',
    waiting: (stats) => stats.postsToAsk + stats.postsDueToday,
  },
  { label: 'Clients', icon: 'clients', to: '/clients', area: 'work' },
  { label: 'Removals', icon: 'removals', to: '/removals', area: 'work' },
  { label: 'Reports', icon: 'reports', to: '/reports', area: 'manage' },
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
  const stats = getDashboardStats(filterByBranch(leads, branch), toIsoDate(new Date()));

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
          {NAV_ITEMS.filter((item) => can(me, item.area)).map((item) => {
            const waiting = item.waiting?.(stats) ?? 0;
            return (
              <li key={item.label}>
                <NavLink
                  to={item.to}
                  className="nav-item"
                  aria-label={waiting > 0 ? `${item.label}, ${waiting} waiting` : undefined}
                  onClick={onClose}
                >
                  <Icon name={item.icon} size={18} />
                  {item.label}
                  {waiting > 0 && <span className="nav-count">{waiting}</span>}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
