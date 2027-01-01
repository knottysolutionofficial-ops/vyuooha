import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fillNewLead, open, openDashboard, openLeads, openStep, save } from '../test/app';
import type { Lead } from '../types/lead';

const stored = (name: string) =>
  (JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[]).find(
    (lead) => lead.customerName === name,
  );

describe('the price calculator', () => {
  it('fills in the total and shares the style and size with the tattoo details', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    await user.selectOptions(screen.getByLabelText('Style'), 'Design Tattoo, colour');
    await user.clear(screen.getByLabelText('Size'));
    await user.type(screen.getByLabelText('Size'), '5');
    expect(screen.getByText('₹3,000')).toBeInTheDocument();
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('3000');
    await user.type(screen.getByLabelText('Advance received (₹)'), '1000');
    await save(user);
    expect(stored('Test Customer')).toMatchObject({
      actualBudget: 3000,
      tattooDetails: { tattooType: 'Design Tattoo, colour', size: '5 inches' },
    });

    // The bill holds the total from now on
    await user.click(screen.getByRole('link', { name: 'Test Customer' }));
    expect(screen.queryByRole('group', { name: 'Price calculator' })).not.toBeInTheDocument();
    await openStep(user, 'Service');
    await user.clear(screen.getByLabelText('Tattoo size'));
    await user.type(screen.getByLabelText('Tattoo size'), '6');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('3000');
    await save(user);
    expect(stored('Test Customer')).toMatchObject({
      actualBudget: 3000,
      tattooDetails: { tattooType: 'Design Tattoo, colour', size: '6 inches' },
    });
  });

  it('comes only with the booking, and starts from the size of the enquiry', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    expect(screen.queryByRole('group', { name: 'Price calculator' })).not.toBeInTheDocument();
    await openStep(user, 'Service');
    await user.clear(screen.getByLabelText('Tattoo size'));
    await user.type(screen.getByLabelText('Tattoo size'), '6');
    await user.type(screen.getByLabelText('Budget (₹)'), '6000');
    await openStep(user, 'Booking and payment');

    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    expect(screen.queryByLabelText('Tattoo size')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Budget (₹)')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Size')).toHaveValue('6');
    await user.selectOptions(screen.getByLabelText('Style'), 'Name Tattoo');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('2100');
    const order = ['Booked', 'Size', 'Total amount (₹)', 'Advance received (₹)'].map((label) =>
      screen.getByLabelText(label),
    );
    order.slice(1).forEach((field, index) => {
      const before = order[index] as HTMLElement;
      expect(before.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    await user.type(screen.getByLabelText('Advance received (₹)'), '500');
    await save(user);
    // What they first hoped to pay is kept
    expect(stored('Test Customer')).toMatchObject({ budget: 6000, actualBudget: 2100 });
  });

  it('does not keep a calculated total or size for another service', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Removal');
    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    await user.clear(screen.getByLabelText('Size'));
    await user.type(screen.getByLabelText('Size'), '4');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('3200');
    await openStep(user, 'Service');
    await user.click(screen.getByRole('radio', { name: 'Academy' }));
    await openStep(user, 'Booking and payment');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('');
    await openStep(user, 'Service');
    await user.click(screen.getByRole('radio', { name: 'Removal' }));
    await openStep(user, 'Booking and payment');
    expect(screen.getByLabelText('Size')).toHaveValue('');
  });

  it('is in the booking popup too, with the size of the enquiry', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await openStep(user, 'Service');
    await user.type(screen.getByLabelText('Budget (₹)'), '2000');
    await user.clear(screen.getByLabelText('Tattoo size'));
    await user.type(screen.getByLabelText('Tattoo size'), '6');
    await openStep(user, 'Booking and payment');
    await save(user);
    const lead = stored('Test Customer');
    if (!lead) throw new Error('The lead was not saved');
    cleanup();
    open(`/leads/${lead.leadId}/view`);
    await user.click(screen.getByRole('button', { name: 'Take advance' }));
    expect(screen.getByLabelText('Size')).toHaveValue('6');
    await user.selectOptions(screen.getByLabelText('Style'), 'Name Tattoo');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('2100');
  });

  it('works out the total from the style and size', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    const calculator = () => within(screen.getByRole('group', { name: 'Price calculator' }));
    await user.selectOptions(calculator().getByLabelText('Style'), 'Name Tattoo');
    await user.clear(calculator().getByLabelText('Size'));
    await user.type(calculator().getByLabelText('Size'), '4');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('1400');
  });

  it('takes any typed size, and keeps it with the lead', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    await user.selectOptions(screen.getByLabelText('Style'), 'Name Tattoo');
    await user.type(screen.getByLabelText('Size'), 'big');
    expect(screen.getByText('Type a number from 1 to 999')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Size'));
    await user.type(screen.getByLabelText('Size'), '45');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('15750');
    await user.type(screen.getByLabelText('Advance received (₹)'), '1000');
    await save(user);
    expect(stored('Test Customer')).toMatchObject({ actualBudget: 15750, tattooDetails: { size: '45 inches' } });

    await user.click(screen.getByRole('link', { name: 'Test Customer' }));
    await openStep(user, 'Service');
    expect(screen.getByLabelText('Tattoo size')).toHaveValue('45');
  });

  it('asks only for what the service needs', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Removal');
    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    expect(screen.queryByLabelText('Style')).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText('Size'));
    await user.type(screen.getByLabelText('Size'), '4');
    expect(screen.getByText('₹3,200')).toBeInTheDocument();
    await openStep(user, 'Service');
    await user.click(screen.getByRole('radio', { name: 'Piercing' }));
    await openStep(user, 'Booking and payment');
    expect(screen.queryByLabelText('Size')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Piercing', { selector: 'select' }), 'Belly piercing');
    expect(screen.getByLabelText('Total amount (₹)')).toHaveValue('1000');
    await openStep(user, 'Service');
    await user.click(screen.getByRole('radio', { name: 'Academy' }));
    await openStep(user, 'Booking and payment');
    expect(screen.getByRole('group', { name: 'Price calculator' })).toHaveTextContent('Academy is not on the price list');
  });

  it('sets the first price on a new bill, and closes with the saved row', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await save(user);
    await user.click(screen.getByRole('link', { name: 'Test Customer' }));
    cleanup();
    open(`/leads/${stored('Test Customer')?.leadId}/bill`);
    await user.selectOptions(screen.getByLabelText('Style'), 'Name Tattoo');
    await user.clear(screen.getByLabelText('Size'));
    await user.type(screen.getByLabelText('Size'), '6');
    expect(screen.getByLabelText('Price of service 1')).toHaveValue('2100');
    await user.click(screen.getByRole('button', { name: 'Save bill' }));
    expect(stored('Test Customer')).toMatchObject({
      bill: { items: [{ price: 2100 }] },
      tattooDetails: { tattooType: 'Name Tattoo', size: '6 inches' },
    });
    expect(screen.queryByRole('group', { name: 'Price calculator' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit service 1' }));
    expect(screen.getByLabelText('Size')).toHaveValue('6');
  });

  it('works while booking from a call, and keeps the tattoo style and size', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Follow-ups,/ }));
    const name = (JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[]).find(
      (lead) =>
        lead.service === 'Tattoo' &&
        screen.queryByRole('button', { name: `Log call with ${lead.customerName}` }),
    )?.customerName;
    if (!name) throw new Error('No tattoo lead to call');
    await user.click(screen.getByRole('button', { name: `Log call with ${name}` }));
    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    await user.click(screen.getByRole('button', { name: 'Next: advance payment' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.selectOptions(dialog.getByLabelText('Style'), 'Cover-up Tattoo');
    await user.clear(dialog.getByLabelText('Size'));
    await user.type(dialog.getByLabelText('Size'), '4');
    expect(dialog.getByLabelText('Total amount (₹)')).toHaveValue('2000');
    await user.type(dialog.getByLabelText('Advance received (₹)'), '500');
    await user.click(dialog.getByRole('button', { name: 'Book appointment' }));
    expect(stored(name)).toMatchObject({
      actualBudget: 2000,
      tattooDetails: { tattooType: 'Cover-up Tattoo', size: '4 inches' },
    });
  });
});
