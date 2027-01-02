import { Link, useLocation } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import type { BranchFilter } from '../types/lead';
import { spoken, useMenu } from './menu';
import { UserMenu } from './UserMenu';

interface SidebarProps {
  branch: BranchFilter;
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ branch, open, onClose }: SidebarProps) {
  const { groups } = useMenu(branch, useLocation().pathname);

  return (
    <aside id="sidebar" className={open ? 'sidebar sidebar-open' : 'sidebar'}>
      <div className="sidebar-top">
        <Logo width={130} />
        <button type="button" className="icon-button mobile-only" aria-label="Close menu" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <nav aria-label="Main" data-lenis-prevent>
        {groups.map(
          ({ group, items }) =>
            items.length > 0 && (
              <section key={group} aria-label={group}>
                <h2 className="nav-heading">{group}</h2>
                <ul>
                  {items.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.to}
                        className={item.current ? 'nav-item active' : 'nav-item'}
                        aria-current={item.current ? 'page' : undefined}
                        aria-label={spoken(item)}
                        onClick={onClose}
                      >
                        <Icon name={item.icon} size={18} />
                        {item.label}
                        {item.count > 0 && (
                          <span className={item.missed > 0 ? 'nav-count nav-missed' : 'nav-count'}>{item.count}</span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ),
        )}
      </nav>
      <UserMenu branch={branch} />
    </aside>
  );
}
