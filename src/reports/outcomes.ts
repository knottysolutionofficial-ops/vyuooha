import type { ReactNode } from 'react';
import type { Lead } from '../types/lead';
import { changePercent, outcomesOf, type Outcomes } from './report';
import type { ReportColumn } from './ReportTable';

export const percent = (value: number) => `${Number(value.toFixed(1))}%`;
const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

export interface PerformanceRow {
  name: string;
  now: Outcomes;
  before: Outcomes;
}

export function performanceColumns(
  header: string,
  before: string,
  showName: (name: string) => ReactNode = (name) => name,
): ReportColumn<PerformanceRow>[] {
  return [
    { header, value: (row) => row.name, render: (row) => showName(row.name) },
    { header: 'Leads', numeric: true, value: (row) => row.now.total },
    { header: before, numeric: true, value: (row) => row.before.total },
    {
      header: 'Change',
      numeric: true,
      value: (row) => row.now.total - row.before.total,
      format: signed,
    },
    {
      header: 'Change %',
      numeric: true,
      value: (row) => changePercent(row.now.total, row.before.total),
      format: percent,
    },
    { header: 'Completed', numeric: true, value: (row) => row.now.completed },
    { header: 'Pending', numeric: true, value: (row) => row.now.pending },
    { header: 'Cancelled', numeric: true, value: (row) => row.now.cancelled },
    { header: 'Lost', numeric: true, value: (row) => row.now.lost },
    {
      header: 'Completion rate',
      numeric: true,
      value: (row) => (row.now.total === 0 ? null : (row.now.completed / row.now.total) * 100),
      format: percent,
    },
  ];
}

/** What became of the leads under each name, in both periods. */
export const performanceRows = (
  names: readonly string[],
  nameOf: (lead: Lead) => string,
  now: readonly Lead[],
  before: readonly Lead[],
): PerformanceRow[] =>
  names.map((name) => ({
    name,
    now: outcomesOf(now.filter((lead) => nameOf(lead) === name)),
    before: outcomesOf(before.filter((lead) => nameOf(lead) === name)),
  }));
