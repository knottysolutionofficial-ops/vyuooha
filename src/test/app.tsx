import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect } from 'vitest';
import { App } from '../App';
import { FIRST_USERS } from '../auth/UsersContext';
import type { Branch } from '../types/lead';

/** The real MD and manager passwords are not in the code, so tests log in as md and manager without one. */
export const TEST_USERS = FIRST_USERS.map((user) => ({
  ...user,
  username: { 'U-1': 'md', 'U-2': 'manager' }[user.userId] ?? user.username,
  password: null,
}));

export function open(path = '/') {
  const saved = ['v2', 'v3'].some((version) => localStorage.getItem(`vyuooha-crm-users-${version}`));
  if (!saved) localStorage.setItem('vyuooha-crm-users-v3', JSON.stringify(TEST_USERS));
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

/** Logs in, and picks the branch when the CRM asks for one. */
export async function logIn(username: string, branch: Branch = 'Coimbatore') {
  const user = open();
  await user.type(screen.getByLabelText('Username'), username);
  await user.type(screen.getByLabelText('Password'), 'secret1');
  await user.click(screen.getByRole('button', { name: 'Log in' }));
  // Checking a password takes a moment
  await waitFor(() =>
    expect(document.querySelector('.choose-branch, .app, .field-error')).not.toBeNull(),
  );
  const option = screen.queryByRole('button', { name: branch });
  if (option) await user.click(option);
  return user;
}

export const openDashboard = (branch?: Branch) => logIn('md', branch);

export async function openLeads(branch?: Branch) {
  const user = await openDashboard(branch);
  await user.click(screen.getByRole('link', { name: 'Leads' }));
  return user;
}
type User = Awaited<ReturnType<typeof openLeads>>;

export const choose = (user: User, option: string) =>
  user.click(screen.getByRole('radio', { name: option }));

export async function fillNewLead(user: User, service: string) {
  await user.click(screen.getByRole('link', { name: 'Add lead' }));
  await user.type(screen.getByLabelText('Customer name'), 'Test Customer');
  await user.type(screen.getByLabelText('Mobile'), '+91 9000012345');
  await choose(user, 'Walk-in');
  await choose(user, service);
  await user.selectOptions(screen.getByLabelText('Admin'), 'Admin 1');
}
export const save = (user: User) => user.click(screen.getByRole('button', { name: 'Save lead' }));
