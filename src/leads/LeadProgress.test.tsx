import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import type { Lead } from '../types/lead';
import { LeadProgress } from './LeadProgress';

const leads = createMockLeads(new Date());
const pick = (test: (lead: Lead) => boolean) => leads.find(test) as Lead;
const done = () => screen.queryAllByText('(done)').length;

describe('progress of a lead', () => {
  it('points at booking for a new enquiry', () => {
    render(<LeadProgress lead={pick((lead) => lead.leadStatus === 'New')} />);
    expect(done()).toBe(1);
    expect(screen.getByText('Booked')).toHaveAttribute('aria-current', 'step');
  });

  it('is full for a finished customer', () => {
    render(<LeadProgress lead={pick((lead) => lead.leadStatus === 'Completed')} />);
    expect(done()).toBe(5);
  });

  it('is left out for a lost lead', () => {
    render(<LeadProgress lead={pick((lead) => lead.leadStatus === 'Lost')} />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
