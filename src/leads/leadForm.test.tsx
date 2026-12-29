import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { choose, fillNewLead, openLeads, save } from '../test/app';
import type { Lead } from '../types/lead';
import { addDays, toIsoDate } from '../utils/dates';

describe('lead form', () => {
  it('explains what is missing and focuses the first problem', async () => {
    const user = await openLeads();
    await user.click(screen.getByRole('link', { name: 'Add lead' }));
    await save(user);
    expect(screen.getByLabelText('Customer name')).toHaveFocus();
    expect(screen.getByText('Enter a 10-digit mobile number')).toBeInTheDocument();
    expect(screen.getByText('Choose a service')).toBeInTheDocument();
  });

  it('has no post fields, and an edit keeps what the Posts page saved', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Piercing');
    await user.type(screen.getByLabelText('Budget (₹)'), '1000');
    await user.selectOptions(screen.getByLabelText('Booking status'), 'Completed');
    await user.type(screen.getByLabelText('Full payment received (₹)'), '1000');
    expect(screen.queryByText(/post date/i)).not.toBeInTheDocument();
    await save(user);

    await user.click(screen.getByRole('link', { name: /^Posts/ }));
    await user.click(screen.getByRole('button', { name: 'Edit post for Test Customer' }));
    await user.click(screen.getByRole('radio', { name: 'With Face' }));
    await user.click(screen.getByLabelText('Uploaded to social media'));
    await user.click(screen.getByLabelText('Shared with client'));
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    expect(screen.getByRole('status')).toHaveTextContent('Now in Clients.');

    // Finished, so only a search finds it among the leads
    await user.click(screen.getByRole('link', { name: 'Leads' }));
    expect(screen.queryByRole('link', { name: 'Test Customer' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Search'), 'Test');
    await user.click(screen.getByRole('link', { name: 'Test Customer' }));
    await choose(user, 'Hot');
    await save(user);
    const row = screen.getByRole('link', { name: 'Test Customer' }).closest('tr');
    expect(row).toHaveTextContent('Completed');
    expect(row).not.toHaveTextContent('Post Pending');
  });

  it('asks in the order of the Google Form', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    const fields = [
      'Date', 'Executive', 'Customer name', 'Mobile', 'City', 'Meta', 'Tattoo', 'Tattoo size', 'Body placement',
      'Budget (₹)', 'Preferred appointment date', 'Preferred artist', 'Hot', 'Follow-up date', 'Remarks',
      'Lead status', 'Booking status', 'Occupation', 'Aadhaar number',
    ].map((label) => screen.getByLabelText(label));
    fields.slice(1).forEach((field, index) => {
      const before = fields[index] as HTMLElement;
      expect(before.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it('keeps the wishes of an enquiry, and still lets another artist take the booking', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    const tomorrow = toIsoDate(addDays(new Date(), 1));
    await user.type(screen.getByLabelText('City'), 'Madurai');
    await user.selectOptions(screen.getByLabelText('Tattoo size'), '6 inches');
    await user.type(screen.getByLabelText('Body placement'), 'Hand');
    fireEvent.change(screen.getByLabelText('Preferred appointment date'), { target: { value: tomorrow } });
    await user.selectOptions(screen.getByLabelText('Preferred artist'), 'Artist Pranav');
    await save(user);
    const saved = () =>
      (JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[]).find(
        (lead) => lead.customerName === 'Test Customer',
      );
    expect(saved()).toMatchObject({
      city: 'Madurai',
      preferredDate: tomorrow,
      artist: 'Artist Pranav',
      appointmentDate: null,
      bookingStatus: 'Pending',
      tattooDetails: { size: '6 inches', bodyPlacement: 'Hand', artist: '' },
    });

    await user.click(screen.getByRole('link', { name: 'Test Customer' }));
    await user.selectOptions(screen.getByLabelText('Booking status'), 'Advance Received');
    expect(screen.getByLabelText('Appointment date')).toHaveValue(tomorrow);
    await user.selectOptions(screen.getByLabelText('Preferred artist'), 'Dinesh Sir');
    await user.type(screen.getByLabelText('Total amount (₹)'), '3000');
    await user.type(screen.getByLabelText('Advance received (₹)'), '500');
    await save(user);
    expect(saved()).toMatchObject({
      appointmentDate: tomorrow,
      artist: 'Dinesh Sir',
      tattooDetails: { size: '6 inches', artist: 'Dinesh Sir' },
    });
  });

  it('offers the set for removals and takes the executive and artists from the branch', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Removal');
    expect(screen.getByLabelText('Set')).toBeInTheDocument();
    const branches = screen.getAllByLabelText('Branch');
    await user.selectOptions(branches[branches.length - 1] as HTMLElement, 'Ramanathapuram');
    expect(screen.getByLabelText('Preferred artist')).toHaveTextContent('Artist Munish');
    expect(screen.getByLabelText('Preferred artist')).not.toHaveTextContent('Artist Vetri');
    expect(screen.getByLabelText('Executive')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Executive')).toHaveValue('Executive Ramnad');
  });

  it('tracks progress, notes a repeat customer and fills a quick follow-up date', async () => {
    const user = await openLeads();
    await user.click(screen.getByRole('link', { name: 'Add lead' }));
    expect(screen.getByText('2 of 6 required fields done')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Mobile'), '9000000001');
    expect(screen.getByText('3 of 6 required fields done')).toBeInTheDocument();
    expect(screen.getByText(/Also on CBE-TAT-\d{4} \(Arun Kumar\)/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tomorrow' }));
    expect(screen.getByLabelText('Follow-up date')).not.toHaveValue('');
    await choose(user, 'Cold');
    await user.click(screen.getByRole('button', { name: 'Clear interest level' }));
    expect(screen.getByRole('radio', { name: 'Cold' })).not.toBeChecked();
    await save(user);
    expect(screen.getByRole('link', { name: /Enquiry/ })).toHaveTextContent('3 to fix');
  });

  it('searches and filters the list', async () => {
    const user = await openLeads();
    const rows = () => within(screen.getByRole('table', { name: 'Leads' })).getAllByRole('row').slice(1);
    expect(rows()).toHaveLength(20);
    expect(screen.getByText('1–20 of 46')).toBeInTheDocument(); // 88 without the 42 in Clients
    await user.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(rows()).toHaveLength(6);
    await user.selectOptions(screen.getByLabelText('Lead status'), 'Completed');
    expect(screen.getByText('1–20 of 42')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Lead status'), '');
    // A filter starts again from the first page
    await user.selectOptions(screen.getByLabelText('Service'), 'Removal');
    expect(rows().length).toBeGreaterThan(2);
    await user.selectOptions(screen.getByLabelText('Set'), 'Set 02');
    expect(rows()).toHaveLength(1);
    await user.type(screen.getByLabelText('Search'), 'nobody');
    expect(screen.getByText('No leads match these filters.')).toBeInTheDocument();
  });
});
