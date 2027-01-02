import type { ReactNode } from 'react';
import { Paged } from './Paged';

export interface Column<Row> {
  header: string;
  render: (row: Row) => ReactNode;
}

interface DataTableProps<Row> {
  label: string;
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  emptyMessage: string;
  /** Highlights rows whose day has passed. The row should also say so in words. */
  isLate?: (row: Row) => boolean;
  /** Names a style for the whole table. */
  className?: string;
}

/** Shown a page at a time. A table on wide screens and a list of stacked rows on phones.
    The explicit roles keep it a table for screen readers when CSS restacks it. */
export function DataTable<Row>({
  label,
  columns,
  rows,
  rowKey,
  emptyMessage,
  isLate,
  className = '',
}: DataTableProps<Row>) {
  if (rows.length === 0) return <p className="empty">{emptyMessage}</p>;

  return (
    <Paged items={rows} label={label}>
      {(visible) => (
        <div className="table-scroll">
          <table role="table" aria-label={label} className={`data-table ${className}`.trim()}>
            <thead role="rowgroup">
              <tr role="row">
                {columns.map((column) => (
                  <th key={column.header} role="columnheader" scope="col">
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {visible.map((row) => (
                <tr key={rowKey(row)} role="row" className={isLate?.(row) ? 'row-late' : undefined}>
                  {columns.map((column) => (
                    <td key={column.header} role="cell" data-label={column.header}>
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Paged>
  );
}
