import { Link, useSearchParams } from 'react-router-dom';
import { withoutPages } from './Paged';

export interface ViewTab<View extends string> {
  view: View;
  label: string;
  count?: number;
  /** Marks the count when there is anything in a list that should be empty. */
  alert?: boolean;
}

interface ViewTabsProps<View extends string> {
  label: string;
  tabs: readonly ViewTab<View>[];
  current: View;
  /** Filters inside a page look like buttons, so they are not taken for its tabs. */
  className?: string;
  /** The name in the address, for a page that already uses ?view= */
  param?: string;
}

/** Links that switch the list on a page. The choice lives in the address, as ?view=today. */
export function ViewTabs<View extends string>({ label, tabs, current, className = 'tabs', param = 'view' }: ViewTabsProps<View>) {
  const [params] = useSearchParams();
  const search = (view: View) => {
    const next = withoutPages(params);
    next.set(param, view);
    return `?${next}`;
  };

  return (
    <nav aria-label={label} className={className}>
      {tabs.map(({ view, label: text, count, alert }) => (
        <Link key={view} to={search(view)} aria-current={view === current ? 'page' : undefined}>
          {text}
          {count !== undefined && (
            <>
              {' '}
              <span className={alert && count > 0 ? 'count count-alert' : 'count'}>{count}</span>
            </>
          )}
        </Link>
      ))}
    </nav>
  );
}
