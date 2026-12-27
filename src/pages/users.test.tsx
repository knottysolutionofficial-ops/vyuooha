import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { logIn, openDashboard, TEST_USERS } from '../test/app';

type User = Awaited<ReturnType<typeof openDashboard>>;

async function switchTo(user: User, from: string, username: string, password = 'secret1') {
  await user.click(screen.getByRole('button', { name: `Account menu for ${from}` }));
  await user.click(screen.getByRole('button', { name: 'Log out' }));
  await user.type(screen.getByLabelText('Username'), username);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('users', () => {
  it('adds an admin who can log in and only sees their branch', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: 'Users' }));
    await user.click(screen.getByRole('button', { name: 'Add user' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Name'), 'Test Person');
    await user.click(dialog.getByRole('radio', { name: 'Lead Admin' }));
    await user.type(dialog.getByLabelText('Username'), 'md');
    await user.click(dialog.getByRole('button', { name: 'Add user' }));
    expect(dialog.getByText('This username is already taken')).toBeInTheDocument();
    expect(dialog.getByText('Choose a branch')).toBeInTheDocument();
    expect(dialog.getByText('Use at least 6 characters')).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Password'), 'blue-ink-7');
    await user.type(dialog.getByLabelText('Username'), '2');
    await user.click(dialog.getByRole('radio', { name: 'Ramanathapuram' }));
    await user.click(dialog.getByRole('button', { name: 'Add user' }));
    expect(await screen.findByText('Test Person added. Username: md2')).toBeInTheDocument();
    expect(localStorage.getItem('vyuooha-crm-users-v3')).toContain('md2');
    expect(localStorage.getItem('vyuooha-crm-users-v3')).not.toContain('blue-ink-7');

    await switchTo(user, 'MD', 'MD2', 'wrong-one');
    expect(await screen.findByText('Wrong password')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'blue-ink-7');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Posts/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Change branch' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Leads' }));
    expect(screen.getByText('18 shown')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Add lead' }));
    expect(screen.getByLabelText('Admin')).toHaveValue('Test Person');
  });

  it('lets an added user log in from a new tab', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: 'Users' }));
    await user.click(screen.getByRole('button', { name: 'Add user' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Name'), 'Test Manager');
    await user.type(dialog.getByLabelText('Username'), 'manager2');
    await user.type(dialog.getByLabelText('Password'), 'secret1');
    await user.click(dialog.getByRole('radio', { name: 'Manager' }));
    await user.click(dialog.getByRole('button', { name: 'Add user' }));
    await screen.findByText('Test Manager added. Username: manager2');

    // A new tab starts with its own empty sessionStorage
    cleanup();
    sessionStorage.clear();
    await logIn('manager2');
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('sets a password for a user who had none, and keeps it on later edits', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: 'Users' }));
    const edit = async (field: string, text: string) => {
      await user.click(screen.getByRole('button', { name: 'Edit Admin 1' }));
      const dialog = within(screen.getByRole('dialog'));
      await user.type(dialog.getByLabelText(field), text);
      await user.click(dialog.getByRole('button', { name: 'Save user' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    };
    await edit('New password', 'red-ink-9');
    await edit('Username', '9');
    await switchTo(user, 'MD', 'admin19', 'secret1');
    expect(await screen.findByText('Wrong password')).toBeInTheDocument();
  });

  it('keeps a switched-off user out, and an MD cannot switch themselves off', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: 'Users' }));
    expect(screen.queryByRole('button', { name: 'Switch off MD' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Switch off Admin 1' }));
    await switchTo(user, 'MD', 'admin1');
    expect(await screen.findByText('No active user has this username')).toBeInTheDocument();
  });

  it('gives the MD a new login in browsers with older saved users, and keeps the added ones', async () => {
    const added = { ...TEST_USERS[2], userId: 'U-9', name: 'Added Admin', username: 'added' };
    localStorage.setItem('vyuooha-crm-users-v2', JSON.stringify([...TEST_USERS, added]));
    const user = await logIn('md');
    expect(await screen.findByText('No active user has this username')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Username'));
    await user.type(screen.getByLabelText('Username'), 'vyuooha.ceo');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Wrong password')).toBeInTheDocument();
    cleanup();
    await logIn('added');
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });
});
