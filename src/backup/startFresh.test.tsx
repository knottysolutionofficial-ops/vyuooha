import { screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { logIn } from '../test/app';

const saved = (key: string) => JSON.parse(localStorage.getItem(`vyuooha-crm-${key}`) ?? 'null') as unknown;
const DAY = { userId: 'U-3', date: '2026-12-01', login: '09:40', logout: '18:50', branch: 'Coimbatore', mark: null, changedBy: null };
const TERMS = { userId: 'U-3', start: '2026-12-01', salary: [{ from: '2026-12-01', value: 10000 }] };
const ENTRY = { id: 'a', kind: 'Count', date: '2026-12-01', at: '2026-12-01T05:00:00.000Z', branch: 'Coimbatore', by: 'MD', lines: [], note: '' };
const EXPENSE = {
  id: 'b', branch: 'Coimbatore', date: '2026-12-01', category: 'Rent', amount: 15000, paidTo: '', method: 'UPI', note: '', monthly: true, by: 'MD', at: '2026-12-01T05:00:00.000Z',
};

function fill() {
  localStorage.setItem('vyuooha-crm-attendance-v1', JSON.stringify({ days: [DAY], terms: [TERMS] }));
  localStorage.setItem('vyuooha-crm-old-tattoo-numbers', JSON.stringify({ Coimbatore: { Tattoo: 40 } }));
  localStorage.setItem('vyuooha-crm-notices-read-U-1', '["a"]');
  localStorage.setItem('vyuooha-crm-ratings-v1', '[]');
  localStorage.setItem('vyuooha-crm-stock-v1', JSON.stringify({ products: [], entries: [ENTRY], lists: {}, expenses: [EXPENSE] }));
}

async function openDialog() {
  const user = await logIn('md');
  await user.click(screen.getByRole('link', { name: 'Settings' }));
  await user.click(screen.getByRole('link', { name: 'Backup' }));
  await user.click(screen.getByRole('button', { name: 'Delete all data' }));
  return { user, dialog: within(screen.getByRole('dialog')) };
}

afterEach(() => vi.restoreAllMocks());

it('deletes the entries but keeps logins and settings', async () => {
  fill();
  const { user, dialog } = await openDialog();
  await user.click(dialog.getByLabelText('Download an Excel copy first'));
  await user.click(dialog.getByRole('button', { name: 'Delete everything' }));
  expect(dialog.getByText('Type DELETE')).toBeInTheDocument();
  expect(saved('leads-v11')).not.toEqual([]);

  await user.type(dialog.getByLabelText(/^Type DELETE to confirm/), 'delete');
  await user.click(dialog.getByRole('button', { name: 'Delete everything' }));
  expect(screen.getByText('All data is deleted. The CRM is empty now.')).toBeInTheDocument();
  expect(saved('leads-v11')).toEqual([]);
  expect(saved('attendance-v1')).toEqual({ terms: [TERMS] });
  expect(saved('old-tattoo-numbers')).toMatchObject({ Coimbatore: { Tattoo: 40 } });
  expect(saved('stock-v1')).toEqual({ products: [], lists: {} });
  expect(saved('notices-read-U-1')).toBeNull();
  expect(saved('users-v4')).not.toBeNull();

  // The open pages are empty at once, and the fake leads do not come back
  await user.click(screen.getByRole('link', { name: /^Enquiries/ }));
  expect(screen.queryAllByText(/CBE-TAT-\d+/)).toHaveLength(0);
});

it('resets the settings too when asked, after a copy, and stops the folder backup', async () => {
  fill();
  const backup = { mode: 'folder', folderName: 'Studio', lastDay: '2999-01-01', lastAt: Date.now() };
  localStorage.setItem('vyuooha-crm-backup-v1', JSON.stringify(backup));
  const makeUrl = vi.fn(() => 'blob:copy');
  Object.assign(URL, { createObjectURL: makeUrl, revokeObjectURL: () => {} });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

  const { user, dialog } = await openDialog();
  await user.click(dialog.getByLabelText(/^Also reset settings/));
  await user.type(dialog.getByLabelText(/^Type DELETE to confirm/), 'DELETE');
  makeUrl.mockClear();
  await user.click(dialog.getByRole('button', { name: 'Delete everything' }));
  expect(makeUrl).toHaveBeenCalledOnce();
  expect(saved('attendance-v1')).toBeNull();
  expect(saved('stock-v1')).toBeNull();
  expect(saved('old-tattoo-numbers')).toEqual({});
  expect(saved('backup-v1')).toMatchObject({ mode: null });
});

it('is not offered to the manager', async () => {
  const user = await logIn('manager');
  await user.click(screen.getByRole('link', { name: 'Settings' }));
  await user.click(screen.getByRole('link', { name: 'Backup' }));
  expect(screen.queryByRole('button', { name: 'Delete all data' })).not.toBeInTheDocument();
});
