import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import { backupDue, NO_BACKUP, REFRESH_MS } from './schedule';
import { backupSheets } from './workbook';
import { buildXlsx, columnName } from './xlsx';

const TODAY = '2026-12-26';
const leads = createMockLeads(new Date(2026, 11, 26));

describe('the daily backup', () => {
  it('runs once a day, and keeps a folder up to date after changes', () => {
    const now = 1_000 * REFRESH_MS;
    const folder = { ...NO_BACKUP, mode: 'folder', lastDay: TODAY, lastAt: now - REFRESH_MS } as const;
    expect(backupDue(NO_BACKUP, TODAY, now, true)).toBe(false);
    expect(backupDue({ ...folder, lastDay: '2026-12-25' }, TODAY, now, false)).toBe(true);
    expect(backupDue(folder, TODAY, now, true)).toBe(true);
    expect(backupDue(folder, TODAY, now, false)).toBe(false);
    expect(backupDue({ ...folder, lastAt: now - 1 }, TODAY, now, true)).toBe(false);
    expect(backupDue({ ...folder, mode: 'download' }, TODAY, now, true)).toBe(false);
  });

  it('has every lead and payment, but never a whole Aadhaar number', () => {
    const [first, ...rest] = leads;
    if (!first) throw new Error('No fake leads');
    const sheets = backupSheets([{ ...first, aadhaarNumber: '234567890123' }, ...rest], TODAY, [
      { userId: 'U-3', name: 'Executive Coimbatore', month: '2026-12', stars: 4, note: '', ratedBy: 'Manager', ratedOn: TODAY },
    ], [
      { userId: 'U-5', name: 'Artist Vetri', date: TODAY, login: '10:00', logout: '19:30', branch: 'Coimbatore', mark: null, changedBy: null },
    ]);
    const rows = (name: string) => sheets.find((sheet) => sheet.name === name)?.rows ?? [];
    expect(rows('All leads')).toHaveLength(leads.length);
    expect(rows('Payments')).toHaveLength(leads.flatMap((lead) => lead.bill?.payments ?? []).length);
    expect(rows('Staff ratings')).toHaveLength(1);
    expect(JSON.stringify(sheets)).toContain('"0123"');
    expect(JSON.stringify(sheets)).not.toContain('234567890123');
    for (const { headers, rows } of sheets) {
      expect(rows.every((row) => row.length <= headers.length)).toBe(true);
    }
  });

  it('writes text safely, and dates as Excel dates', () => {
    const file = buildXlsx([
      { name: 'One', headers: ['A'], rows: [['=1+1 <&"\u0001'], [{ date: '2026-12-26' }], [250.5], [null]] },
    ]);
    const sheet = strFromU8(unzipSync(file)['xl/worksheets/sheet1.xml'] ?? new Uint8Array());
    expect(sheet).toContain('=1+1 &lt;&amp;&quot;</t>');
    expect(sheet).not.toContain('<f>');
    expect(sheet).toContain('<v>46382</v>');
    expect(sheet).toContain('<v>250.5</v>');
    expect([0, 25, 26, 51, 52].map(columnName)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA']);
  });
});
