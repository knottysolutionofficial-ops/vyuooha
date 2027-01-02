import { cleanup, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fillNewLead, logIn } from '../test/app';

beforeEach(() => localStorage.clear());

const openPrices = async (username: string) => {
  const user = await logIn(username);
  await user.click(screen.getByRole('link', { name: /^Billing/ }));
  await user.click(screen.getByRole('link', { name: 'Price calculator' }));
  return user;
};

describe('the Price calculator page', () => {
  it('works out a price for reference, but an admin cannot change the list', async () => {
    const user = await openPrices('admin1');
    await user.selectOptions(screen.getByLabelText('Style'), 'Name Tattoo');
    await user.clear(screen.getByLabelText('Size'));
    await user.type(screen.getByLabelText('Size'), '6');
    expect(screen.getByText('₹2,100')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Removal' }));
    expect(screen.queryByLabelText('Style')).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText('Size'));
    await user.type(screen.getByLabelText('Size'), '4');
    expect(screen.getByText('₹3,200')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Piercing prices' })).toHaveTextContent('Belly piercing₹1,000');
    expect(screen.queryByRole('button', { name: 'Change prices' })).not.toBeInTheDocument();
  });

  it.each(['md', 'manager'])('lets %s change a price, which bookings then use, and undo it', async (username) => {
    const user = await openPrices(username);
    await user.click(screen.getByRole('button', { name: 'Change prices' }));
    const name = () => screen.getByLabelText('Name Tattoo, per inch');
    await user.clear(name());
    await user.click(screen.getByRole('button', { name: 'Save prices' }));
    expect(name()).toHaveFocus();
    expect(screen.getByText('Enter an amount in rupees, such as 400')).toBeInTheDocument();
    await user.type(name(), '450');
    await user.click(screen.getByRole('button', { name: 'Save prices' }));
    const list = () => screen.getByRole('region', { name: 'Tattoo prices' });
    expect(list()).toHaveTextContent('Name Tattoo₹450 per inch');
    expect(screen.getByText(/^Changed .* by /)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(list()).toHaveTextContent('Name Tattoo₹350 per inch');

    await user.click(screen.getByRole('button', { name: 'Change prices' }));
    await user.clear(name());
    await user.type(name(), '450');
    await user.click(screen.getByRole('button', { name: 'Save prices' }));
    cleanup();
    sessionStorage.clear();

    const admin = await logIn('admin1');
    await admin.click(screen.getByRole('link', { name: /^Enquiries/ }));
    await fillNewLead(admin, 'Tattoo');
    await admin.click(screen.getByRole('radio', { name: 'Booked' }));
    await admin.selectOptions(screen.getByLabelText('Style'), 'Name Tattoo');
    await admin.clear(screen.getByLabelText('Size'));
    await admin.type(screen.getByLabelText('Size'), '6');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('2700');
  });
});
