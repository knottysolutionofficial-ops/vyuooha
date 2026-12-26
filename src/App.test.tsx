import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { open, openDashboard } from './test/app';

const followUpRows = () =>
  within(screen.getByRole('table', { name: "Today's follow-ups" })).getAllByRole('row').slice(1);

describe('login', () => {
  it('sends signed-out visitors to the login page', () => {
    open('/dashboard');
    expect(screen.getByRole('heading', { name: 'Log in to the CRM' })).toBeInTheDocument();
    expect(screen.getByAltText('Vyuooha Tattoo Studio')).toBeInTheDocument();
  });

  it('explains what is missing and focuses the first problem', async () => {
    const user = open();
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText('Enter your username')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toHaveFocus();

    await user.type(screen.getByLabelText('Username'), 'sai');
    await user.type(screen.getByLabelText('Password'), 'abc');
    expect(screen.queryByText('Enter your username')).not.toBeInTheDocument();
    expect(screen.getByText('Password must be at least 6 characters')).toBeInTheDocument();
  });

  it('shows and hides the password', async () => {
    const user = open();
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});

describe('dashboard', () => {
  it('opens after a valid login, with every page linked in the sidebar', async () => {
    await openDashboard();
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    const nav = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(nav.getAllByRole('link')).toHaveLength(10);
    expect(nav.getByRole('link', { name: 'Follow-ups, 13 waiting, 5 missed' })).toBeInTheDocument();
  });

  it('shows how many posts are due today', async () => {
    await openDashboard();
    const card = screen.getByText('Posts due today').parentElement;
    expect(card?.querySelector('dd')).toHaveTextContent('2');
  });

  it('filters the cards, charts and table by branch', async () => {
    const user = await openDashboard();
    const cardValue = () =>
      Number(screen.getByText('Follow-ups due today').parentElement?.querySelector('dd')?.textContent);
    const chartText = () => screen.getByRole('table', { name: 'Leads by source' }).textContent;

    expect(followUpRows()).toHaveLength(8);
    expect(cardValue()).toBe(8);
    const before = chartText();

    await user.selectOptions(screen.getByLabelText('Branch'), 'Ramanathapuram');
    expect(followUpRows().length).toBeLessThan(8);
    expect(cardValue()).toBe(followUpRows().length);
    expect(chartText()).not.toBe(before);
  });

  it('opens the mobile menu and closes it with Escape', async () => {
    const user = await openDashboard();
    const trigger = screen.getByRole('button', { name: 'Open menu' });
    await user.click(trigger);
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('logs out from the user menu', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('button', { name: 'Account menu for MD' }));
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    expect(screen.getByRole('heading', { name: 'Log in to the CRM' })).toBeInTheDocument();
  });
});
