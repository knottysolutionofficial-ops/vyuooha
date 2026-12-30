import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Paged } from '../components/Paged';
import type { Lead } from '../types/lead';
import { downloadCsv, type CsvValue } from './csv';

export interface ReportColumn<Row> {
  header: string;
  /** Shown instead of the header, which stays in the download. */
  heading?: ReactNode;
  /** Used in the download, and on screen unless `render` or `format` is given. */
  value: (row: Row) => CsvValue;
  format?: (value: number) => string;
  render?: (row: Row) => ReactNode;
  /** Right-aligned, so digits line up. */
  numeric?: boolean;
}

interface ReportTableProps<Row> {
  title: string;
  description?: string;
  columns: readonly ReportColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  rowTone?: (row: Row) => 'total' | 'previous' | undefined;
  emptyMessage?: string;
  /** For long lists of leads. Summaries stay whole, so their totals make sense. */
  paged?: boolean;
}

/** A figures table with a download. It scrolls sideways on phones, so columns stay comparable. */
export function ReportTable<Row>({
  title,
  description,
  columns,
  rows,
  rowKey,
  rowTone,
  emptyMessage = 'Nothing in this period.',
  paged = false,
}: ReportTableProps<Row>) {
  const show = ({ value, format, render }: ReportColumn<Row>, row: Row): ReactNode => {
    if (render) return render(row);
    const raw = value(row);
    if (raw === null) return '–';
    return typeof raw === 'number' && format ? format(raw) : raw;
  };

  return (
    <Card title={title} {...(description ? { description } : {})}>
      {rows.length === 0 ? (
        <p className="empty">{emptyMessage}</p>
      ) : (
        <>
          <Paged items={rows} label={title} size={paged ? undefined : rows.length}>
            {(visible, start) => (
              <div className="table-scroll" tabIndex={0} role="group" aria-label={`${title}, scrollable`}>
                <table className="report-table" aria-label={title}>
                  <thead>
                    <tr>
                      {columns.map((column) => (
                        <th key={column.header} scope="col" className={column.numeric ? 'num' : undefined}>
                          {column.heading ?? column.header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      // Rows on other pages stay here, because printing shows them all
                      <tr
                        key={rowKey(row)}
                        hidden={index < start || index >= start + visible.length}
                        className={rowTone?.(row)}
                      >
                        {columns.map((column) => (
                          <td key={column.header} className={column.numeric ? 'num' : undefined}>
                            {show(column, row)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Paged>
          <Button
            className="button-secondary button-small download"
            aria-label={`Download ${title}`}
            onClick={() =>
              downloadCsv(title, [
                columns.map((column) => column.header),
                ...rows.map((row) => columns.map((column) => column.value(row))),
              ])
            }
          >
            Download for Excel
          </Button>
        </>
      )}
    </Card>
  );
}

interface MatrixRow {
  name: string;
  previous: boolean;
  cells: readonly number[];
  sum: number;
}

interface MatrixTableProps {
  title: string;
  description?: string;
  rowHeader: string;
  rowNames: readonly string[];
  columnNames: readonly string[];
  rowOf: (lead: Lead) => string;
  columnOf: (lead: Lead) => string;
  measure: (leads: readonly Lead[]) => number;
  /** How a row or column name looks on screen, such as with a logo. */
  showName?: (name: string) => ReactNode;
  format?: (value: number) => string;
  current: readonly Lead[];
  /** Adds a grey row under each row for the earlier period. */
  previous?: { label: string; leads: readonly Lead[] };
}

/** One figure split two ways, such as executive by source, with totals. */
export function MatrixTable({
  title,
  description,
  rowHeader,
  rowNames,
  columnNames,
  rowOf,
  columnOf,
  measure,
  showName = (name) => name,
  format = String,
  current,
  previous,
}: MatrixTableProps) {
  const line = (name: string, leads: readonly Lead[], isPrevious: boolean): MatrixRow => ({
    name,
    previous: isPrevious,
    cells: columnNames.map((column) => measure(leads.filter((lead) => columnOf(lead) === column))),
    sum: measure(leads),
  });
  const both = (name: string, keep: (lead: Lead) => boolean) => [
    line(name, current.filter(keep), false),
    ...(previous ? [line(name, previous.leads.filter(keep), true)] : []),
  ];
  const rows = [
    ...rowNames.flatMap((name) => both(name, (lead) => rowOf(lead) === name)),
    ...(rowNames.length > 1 ? both('Total', () => true) : []),
  ];

  return (
    <ReportTable
      title={title}
      {...(description ? { description } : {})}
      rows={rows}
      rowKey={(row) => `${row.name} ${row.previous}`}
      rowTone={(row) => (row.previous ? 'previous' : row.name === 'Total' ? 'total' : undefined)}
      columns={[
        { header: rowHeader, value: (row) => row.name, render: (row) => showName(row.name) },
        ...(previous
          ? [
              {
                header: 'Period',
                value: (row: MatrixRow) => (row.previous ? previous.label : 'Selected'),
              },
            ]
          : []),
        ...columnNames.map((column, index) => ({
          header: column,
          heading: showName(column),
          numeric: true,
          value: (row: MatrixRow) => row.cells[index] ?? 0,
          format,
        })),
        ...(columnNames.length > 1
          ? [{ header: 'Total', numeric: true, value: (row: MatrixRow) => row.sum, format }]
          : []),
      ]}
    />
  );
}
