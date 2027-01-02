import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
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
export async function enter(user: ReturnType<typeof userEvent.setup>, branch: Branch = 'Coimbatore') {
  await waitFor(() => {
    const failed = screen.queryByText(/^(Wrong password|No active user has this username)$/);
    if (!failed) screen.getByRole('heading', { name: /^Welcome, / });
  });
  const button = screen.queryByRole('button', {
    name: (name) => name === 'Open dashboard' || name === branch,
  });
  if (button) await user.click(button);
}

export async function logIn(username: string, branch?: Branch) {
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
  await user.click(screen.getByRole('link', { name: /^Enquiries/ }));
  return user;
}
type User = Awaited<ReturnType<typeof openLeads>>;

/** Opens a menu entry, then one of the links at the top of its pages. */
export async function openPage(user: User, entry: string, page: string) {
  const menu = within(screen.getByRole('navigation', { name: 'Main' }));
  await user.click(menu.getByRole('link', { name: new RegExp(`^${entry}`) }));
  const pages = within(screen.getByRole('navigation', { name: `More in ${entry}` }));
  await user.click(pages.getByRole('link', { name: new RegExp(`^${page}`) }));
}

/** Opens the three dots of a customer in the Leads list. */
export const openMore = (user: User, name: string) =>
  user.click(screen.getByRole('button', { name: `More for ${name}` }));

export const choose = (user: User, option: string) =>
  user.click(screen.getByRole('radio', { name: option }));

/** Opens a step of the lead form with its tab. */
export const openStep = (user: User, step: 'Customer' | 'Service' | 'Booking and payment') =>
  user.click(
    within(screen.getByRole('navigation', { name: 'Form steps' })).getByRole('button', {
      name: new RegExp(`^${step}`),
    }),
  );

/** Fills in what every lead needs and stops at the last step. */
export async function fillNewLead(user: User, service: string) {
  await user.click(screen.getByRole('link', { name: 'Add lead' }));
  await user.type(screen.getByLabelText('Customer name'), 'Test Customer');
  await user.type(screen.getByLabelText('Mobile'), '+91 9000012345');
  await choose(user, 'Google');
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await choose(user, service);
  await user.click(screen.getByRole('button', { name: 'Next' }));
}
export const save = (user: User) => user.click(screen.getByRole('button', { name: 'Save lead' }));
