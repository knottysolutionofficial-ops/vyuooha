import { screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { openDashboard } from '../test/app';

afterEach(() => {
  delete document.documentElement.dataset['theme'];
});

it('changes to dark mode and back, and remembers it', async () => {
  const user = await openDashboard();
  await user.click(screen.getByRole('button', { name: 'Dark mode' }));
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  expect(localStorage.getItem('vyuooha-crm-theme')).toBe('dark');

  // The account menu has it too, for phones
  await user.click(screen.getByRole('button', { name: /^Account menu/ }));
  const [, inMenu] = screen.getAllByRole('button', { name: 'Light mode' });
  await user.click(inMenu as HTMLElement);
  expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  expect(localStorage.getItem('vyuooha-crm-theme')).toBe('light');
});
