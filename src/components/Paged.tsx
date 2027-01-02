import { useRef, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

export const PAGE_SIZE = 20;

/** Forgets the page of every list, for when a tab, filter or branch changes what they show. */
export function withoutPages(params: URLSearchParams): URLSearchParams {
  return new URLSearchParams([...params].filter(([name]) => !name.startsWith('page')));
}

/** The first, last, current and neighbouring pages. Null stands for a gap. */
export function pageNumbers(current: number, last: number): (number | null)[] {
  const shown = Array.from({ length: last }, (_, index) => index + 1).filter(
    (page) => page === 1 || page === last || Math.abs(page - current) <= 1,
  );
  return shown.flatMap((page, index) => {
    const before = shown[index - 1];
    return before !== undefined && page - before > 1 ? [null, page] : [page];
  });
}

interface PagedProps<Item> {
  items: readonly Item[];
  /** What the list holds, for screen readers. */
  label: string;
  size?: number;
  /** The name in the address. Lists shown together need different ones, all starting with "page". */
  param?: string;
  /** Receives the items on this page and the position of the first one. */
  children: (visible: readonly Item[], start: number) => ReactNode;
}

/** Shows one page of a list. The page is kept in the address, so coming back from a lead finds it. */
export function Paged<Item>({
  items,
  label,
  size = PAGE_SIZE,
  param = 'page',
  children,
}: PagedProps<Item>) {
  const [params, setParams] = useSearchParams();
  const { state }: { state: unknown } = useLocation();
  const top = useRef<HTMLDivElement>(null);

  const last = Math.max(1, Math.ceil(items.length / size));
  const wanted = Math.trunc(Number(params.get(param))) || 1;
  // A list can get shorter while someone is on its last page
  const current = Math.min(Math.max(wanted, 1), last);
  const start = (current - 1) * size;

  const open = (page: number) => {
    const next = new URLSearchParams(params);
    if (page === 1) next.delete(param);
    else next.set(param, String(page));
    setParams(next, { replace: true, state });
    top.current?.scrollIntoView();
  };

  return (
    <div ref={top} className="paged">
      {children(items.slice(start, start + size), start)}
      {last > 1 && (
        <nav className="pager" aria-label={`${label} pages`}>
          <p className="muted">
            {start + 1}–{Math.min(start + size, items.length)} of {items.length}
          </p>
          <div className="pager-buttons">
            <button type="button" disabled={current === 1} onClick={() => open(current - 1)}>
              Previous
            </button>
            {pageNumbers(current, last).map((page, index) =>
              page === null ? (
                <span key={`gap-${index}`} aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={page}
                  type="button"
                  aria-label={`Page ${page}`}
                  aria-current={page === current ? 'page' : undefined}
                  onClick={() => open(page)}
                >
                  {page}
                </button>
              ),
            )}
            <button type="button" disabled={current === last} onClick={() => open(current + 1)}>
              Next
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
