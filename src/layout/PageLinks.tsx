import { Link, useLocation } from 'react-router-dom';
import type { BranchFilter } from '../types/lead';
import { isOpen, spoken, useMenu } from './menu';

/** The small label above a title and, beside it, the other pages of the same menu entry. */
export function PageLinks({ branch }: { branch: BranchFilter }) {
  const { pathname, search } = useLocation();
  const { current } = useMenu(branch, pathname);
  if (!current) return null;
  // Not on a single lead or bill, which have their own buttons
  const links = current.pages.length > 1 && current.pages.some(({ to }) => to.split('?')[0] === pathname);

  return (
    <div className="page-top">
      <p className="page-label">{current.heading ?? current.group}</p>
      {links && (
        <nav aria-label={`More in ${current.label}`} className="page-links">
          {current.pages.map((page) => (
            <Link
              key={page.to}
              to={page.to}
              aria-label={spoken(page)}
              aria-current={isOpen(page.to, pathname, search) ? 'page' : undefined}
            >
              {page.label}
              {page.count > 0 && <span className={page.missed > 0 ? 'nav-count nav-missed' : 'nav-count'}>{page.count}</span>}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
