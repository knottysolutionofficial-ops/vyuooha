import { useId, useState, type ReactNode } from 'react';

interface FiltersProps {
  /** Always in view. */
  search: ReactNode;
  /** How many of the filters are in use, for the button. */
  active: number;
  /** Also always in view, below the rest. */
  after?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** The search and filters above a list. On phones the filters wait behind one button, so the list starts sooner. */
export function Filters({ search, active, after, className = '', children }: FiltersProps) {
  const [open, setOpen] = useState(false);
  const fields = useId();
  return (
    <div className={`form-grid filters with-toggle ${className}`.trim()}>
      {search}
      <button
        type="button"
        className="button button-secondary filter-toggle"
        aria-expanded={open}
        aria-controls={fields}
        onClick={() => setOpen(!open)}
      >
        Filters{active > 0 && ` (${active})`}
      </button>
      <div id={fields} className={open ? 'filter-fields filter-fields-open' : 'filter-fields'}>
        {children}
      </div>
      {after}
    </div>
  );
}
