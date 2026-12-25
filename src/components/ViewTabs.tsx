import { Link, useSearchParams } from 'react-router-dom';
import { withoutPages } from './Paged';

export interface ViewTab<View extends string> {
  view: View;
  label: string;
  count?: number;
}

interface ViewTabsProps<View extends string> {
  label: string;
  tabs: readonly ViewTab<View>[];
  current: View;
}

/** Links that switch the list on a page. The choice lives in the address, as ?view=today. */
export function ViewTabs<View extends string>({ label, tabs, current }: ViewTabsProps<View>) {
  const [params] = useSearchParams();
  const search = (view: View) => {
    const next = withoutPages(params);
    next.set('view', view);
    return `?${next}`;
  };

  return (
    <nav aria-label={label} className="tabs">
      {tabs.map(({ view, label: text, count }) => (
        <Link key={view} to={search(view)} aria-current={view === current ? 'page' : undefined}>
          {text}
          {count !== undefined && (
            <>
              {' '}
              <span className="count">{count}</span>
            </>
          )}
        </Link>
      ))}
    </nav>
  );
}
