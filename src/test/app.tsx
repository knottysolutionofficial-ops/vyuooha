import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { FIRST_USERS } from '../auth/UsersContext';
import type { Branch, BranchFilter } from '../types/lead';

/** The real MD and manager passwords are not in the code, so tests log in as md and manager without one. */
export const TEST_USERS = FIRST_USERS.map((user) => ({
  ...user,
  username: { 'U-1': 'md', 'U-2': 'manager' }[user.userId] ?? user.username,
  password: null,
}));

export function open(path = '/') {
  const saved = ['v2', 'v3', 'v4'].some((version) => localStorage.getItem(`vyuooha-crm-users-${version}`));
  if (!saved) localStorage.setItem('vyuooha-crm-users-v4', JSON.stringify(TEST_USERS));
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

/** Waits for the login, then goes past the welcome screen. Stays on the login page when it failed. */
export async function enter(user: ReturnType<typeof userEvent.setup>, branch: BranchFilter = 'All') {
  await waitFor(() => {
    const failed = screen.queryByText(/^(Wrong password|No active user has this username)$/);
    if (!failed) screen.getByRole('heading', { name: /^Welcome, / });
  });
  const button = screen.queryByRole('button', {
    name: (name) => name === 'Open dashboard' || name === (branch === 'All' ? 'Both branches' : branch),
  });
  if (button) await user.click(button);
}

export async function logIn(username: string, branch?: BranchFilter) {
  const user = open();
  await user.type(screen.getByLabelText('Username'), username);
  await user.type(screen.getByLabelText('Password'), 'secret1');
  await user.click(screen.getByRole('button', { name: 'Log in' }));
  await enter(user, branch);
  return user;
}

export const openDashboard = () => logIn('md');

/** Logs in as Executive Coimbatore, kept to one branch. */
export function openDashboardIn(branch: Branch) {
  const users = TEST_USERS.map((user) => (user.username === 'admin1' ? { ...user, branch } : user));
  localStorage.setItem('vyuooha-crm-users-v4', JSON.stringify(users));
  return logIn('admin1');
}

export async function openLeads() {
  const user = await openDashboard();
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
}
export const save = (user: User) => user.click(screen.getByRole('button', { name: 'Save lead' }));
