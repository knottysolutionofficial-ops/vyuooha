import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { open, openDashboard, openDashboardIn } from './test/app';

describe('login', () => {
  it('sends signed-out visitors to the login page', () => {
    open('/dashboard');
    expect(screen.getByRole('heading', { name: 'Log in to the CRM' })).toBeInTheDocument();
    expect(screen.getByAltText('Vyuooha Tattoo Studio')).toBeInTheDocument();
  });

  it.each([
    ['admin2', 'Welcome, Executive Ramnad', 'Ramanathapuram branch'],
    ['vetri', 'Welcome, Artist Vetri', 'Coimbatore branch'],
  ])('welcomes %s with their branch and no way to switch', async (username, title, branch) => {
    const user = open();
    await user.type(screen.getByLabelText('Username'), username);
    await user.type(screen.getByLabelText('Password'), 'secret1');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByAltText('Vyuooha Tattoo Studio')).toBeInTheDocument();
    expect(screen.getByText(branch)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Choose a branch' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open dashboard' }));
    expect(screen.getByText(branch)).toBeInTheDocument();
  });

  it.each(['md', 'manager'])('lets %s choose one branch after the login, and the other only there', async (username) => {
    const user = open('/leads');
    await user.type(screen.getByLabelText('Username'), username);
    await user.type(screen.getByLabelText('Password'), 'secret1');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    const choices = within(await screen.findByRole('group', { name: 'Choose a branch' }));
    expect(choices.getAllByRole('button').map((button) => button.textContent)).toEqual(['Coimbatore', 'Ramanathapuram']);
    await user.click(choices.getByRole('button', { name: 'Ramanathapuram' }));
    expect(screen.getByText('Ramanathapuram branch')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Coimbatore|Both branches)$/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /^Enquiries/ }));
    expect(screen.getByText('18 shown')).toBeInTheDocument();

    // Loading the page again keeps the branch, and without a choice the CRM asks for it
    cleanup();
    open('/leads');
    expect(screen.getByText('18 shown')).toBeInTheDocument();
    cleanup();
    sessionStorage.removeItem('vyuooha-crm-branch');
    open('/leads');
    expect(screen.getByRole('group', { name: 'Choose a branch' })).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { name: /^Good .*, Vyuooha$/ })).toBeInTheDocument();
    const nav = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(nav.getAllByRole('link')).toHaveLength(10);
    expect(nav.getByRole('link', { name: 'Enquiries, 5 waiting, 2 missed' })).toBeInTheDocument();
  });

  it('shows only the entries of the branch the login belongs to', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Enquiries/ }));
    expect(screen.getByText('28 shown')).toBeInTheDocument();
    expect(screen.queryByLabelText('Branch')).not.toBeInTheDocument();
    expect(screen.getByText('Welcome to Vyuooha Tattoo Studio')).toBeInTheDocument();

    cleanup();
    sessionStorage.clear();
    const admin = await openDashboardIn('Ramanathapuram');
    await admin.click(screen.getByRole('link', { name: /^Enquiries/ }));
    expect(screen.getByText('18 shown')).toBeInTheDocument();
  });

  it('shows the business to the MD without the calls, and the work to an admin', async () => {
    await openDashboard();
    expect(screen.getByText('Money to collect')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Money received by month' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Needs attention' })).not.toBeInTheDocument();
    expect(screen.queryByText(/follow-ups due/i)).not.toBeInTheDocument();
    cleanup();
    sessionStorage.clear();
    await openDashboardIn('Coimbatore');
    expect(screen.getByRole('region', { name: "Needs attention" })).toBeInTheDocument();
    expect(screen.queryByText('Leads by source')).not.toBeInTheDocument();
    expect(screen.getByText('Coimbatore branch')).toBeInTheDocument();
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
