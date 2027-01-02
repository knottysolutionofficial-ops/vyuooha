import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { choose, fillNewLead, openLeads, openMore, openStep, save } from '../test/app';
import { addDays, formatDate, toIsoDate } from '../utils/dates';

describe('saving leads', () => {
  it('keeps every follow-up date and lists them on the lead', async () => {
    const day = (count: number) => toIsoDate(addDays(new Date(), count));
    const shown = () => screen.getByText('Follow-up dates').nextElementSibling?.textContent;
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await user.type(screen.getByLabelText('Follow-up date'), day(2));
    await save(user);
    await openMore(user, 'Test Customer');
    await user.click(screen.getByRole('link', { name: 'View Test Customer' }));
    expect(shown()).toBe(`${formatDate(day(2))} (current)`);

    await user.click(screen.getByRole('link', { name: /^Edit/ }));
    await openStep(user, 'Booking and payment');
    await user.clear(screen.getByLabelText('Follow-up date'));
    await user.type(screen.getByLabelText('Follow-up date'), day(5));
    await save(user);
    expect(shown()).toBe(`${formatDate(day(2))}\n${formatDate(day(5))} (current)`);

    // Saving again without a new date adds nothing, and the form lists them all
    await user.click(screen.getByRole('link', { name: /^Edit/ }));
    expect(screen.getByText('All follow-up dates').nextElementSibling?.textContent).toBe(
      `${formatDate(day(2))}\n${formatDate(day(5))} (current)`,
    );
    await save(user);
    expect(shown()).toBe(`${formatDate(day(2))}\n${formatDate(day(5))} (current)`);

    // A booking clears the next call but not the earlier dates
    await user.click(screen.getByRole('link', { name: /^Edit/ }));
    await openStep(user, 'Service');
    await user.type(screen.getByLabelText('Budget (₹)'), '4000');
    await openStep(user, 'Booking and payment');
    await user.click(screen.getByRole('radio', { name: 'Completed' }));
    await user.type(screen.getByLabelText('Full payment received (₹)'), '4000');
    await save(user);
    expect(shown()).toBe(`${formatDate(day(2))}\n${formatDate(day(5))}`);
  });

  it('gives a new lead ID when the service or branch is corrected', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await save(user);
    expect(screen.getByRole('status')).toHaveTextContent('saved as CBE-TAT-0035.');
    await openMore(user, 'Test Customer');
    await user.click(screen.getByRole('link', { name: 'View Test Customer' }));
    await user.click(screen.getByRole('link', { name: /^Edit/ }));
    await openStep(user, 'Service');
    await choose(user, 'Piercing');
    await save(user);
    expect(screen.getByRole('status')).toHaveTextContent('saved as CBE-PIR-0015.');
    expect(screen.getByRole('heading', { level: 1, name: 'Test Customer' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /^Edit/ }));
    await user.selectOptions(screen.getByLabelText('Branch'), 'Ramanathapuram');
    await save(user);
    expect(screen.getByRole('status')).toHaveTextContent('saved as RMD-PIR-0007.');
  });

  it('needs all 12 Aadhaar digits and hides a saved number', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Piercing');
    const field = () => screen.getByLabelText('Aadhaar number');
    await openStep(user, 'Customer');
    await user.type(field(), '2345 6789');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText(/Enter all 12 digits/)).toBeInTheDocument();
    await user.type(field(), ' 0123');
    await openStep(user, 'Booking and payment');
    await save(user);

    await user.click(screen.getByRole('link', { name: 'Test Customer' }));
    expect(field()).toHaveValue('2345 6789 0123');
    expect(field()).toHaveClass('concealed');
    await user.click(screen.getByRole('button', { name: 'Show Aadhaar number' }));
    expect(field()).not.toHaveClass('concealed');
  });

  it('adds a removal lead with its set, and the dashboard counts it', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    expect(screen.queryByLabelText('Set')).not.toBeInTheDocument();
    await openStep(user, 'Service');
    await choose(user, 'Removal');
    await user.selectOptions(screen.getByLabelText('Set'), 'Set 02');
    await openStep(user, 'Booking and payment');
    await save(user);

    expect(screen.getByRole('status')).toHaveTextContent('Test Customer saved as CBE-REM-0007.');
    const row = screen.getByRole('link', { name: 'Test Customer' }).closest('tr');
    expect(row).toHaveTextContent('90000 12345');
    expect(row).toHaveTextContent('Removal, Set 02');

    await user.click(screen.getByRole('link', { name: 'Dashboard' }));
    expect(screen.getAllByText('55 leads')).toHaveLength(2);
  });

  it('numbers a tattoo when it is completed and keeps the number on later edits', async () => {
    localStorage.setItem(
      'vyuooha-crm-old-tattoo-numbers',
      JSON.stringify({ Coimbatore: 0, Ramanathapuram: 0 }),
    );
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await openStep(user, 'Service');
    await user.type(screen.getByLabelText('Budget (₹)'), '4000');
    await openStep(user, 'Booking and payment');
    await user.click(screen.getByRole('radio', { name: 'Completed' }));
    expect(screen.getByRole('complementary', { name: 'Lead summary' })).toHaveTextContent('Post Pending');
    await user.type(screen.getByLabelText('Full payment received (₹)'), '4000');

    await user.selectOptions(screen.getByLabelText('Style'), 'Design Tattoo');
    await save(user);
    expect(screen.getByRole('status')).toHaveTextContent('Tattoo number 20.');

    await user.click(screen.getByRole('link', { name: 'Test Customer' }));
    expect(screen.queryByRole('heading', { name: 'Tattoo details' })).not.toBeInTheDocument();
    await openStep(user, 'Service');
    await user.clear(screen.getByLabelText('Tattoo size'));
    await user.type(screen.getByLabelText('Tattoo size'), '4');
    await save(user);
    expect(screen.getByRole('status')).toHaveTextContent('saved as CBE-TAT-0035. Tattoo number 20.');
  });
});
