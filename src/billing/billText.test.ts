import { describe, expect, it } from 'vitest';
import { amountInWords, billMessage, billStatus } from './billText';

describe('the message sent with a bill', () => {
  const message = (paid: number, revision = 1, bookingStatus: 'Completed' | 'Cancelled' = 'Completed') =>
    billMessage(
      { customerName: 'Manoj Prabhu', leadId: 'CBE-PIR-0007', bookingStatus },
      {
        items: [{ description: 'Tattoo', date: '2026-12-20', price: 5400, discount: 0 }],
        offerPercent: 0,
        payments: paid ? [{ date: '2026-12-20', amount: paid, method: 'UPI' }] : [],
        revision,
      },
    );

  it('says what is paid and what is left', () => {
    expect(message(3600)).toBe(
      'Hi Manoj Prabhu, thank you for choosing Vyuooha Tattoo Studio. Your bill CBE-PIR-0007 is attached. Total ₹5,400, paid ₹3,600, balance ₹1,800.',
    );
    expect(message(5400)).toMatch(/Total ₹5,400, fully paid\.$/);
    expect(message(0)).toMatch(/Total ₹5,400, to be paid\.$/);
    expect(message(6000)).toMatch(/We will give back ₹600\.$/);
  });

  it('says when it replaces an earlier bill, and asks for no money on a cancelled booking', () => {
    expect(message(3600, 2)).toMatch(/This replaces the bill given earlier\.$/);
    expect(message(3600, 1, 'Cancelled')).toMatch(/is cancelled\. Your bill CBE-PIR-0007 is attached\.$/);
  });
});

describe('the words on a bill', () => {
  it.each([
    [0, 'Rupees Zero Only'],
    [1300, 'Rupees One Thousand Three Hundred Only'],
    [5419, 'Rupees Five Thousand Four Hundred Nineteen Only'],
    [100000, 'Rupees One Lakh Only'],
    [1234567.5, 'Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Fifty Paise Only'],
    [250000000, 'Rupees Twenty Five Crore Only'],
  ])('writes %d the Indian way', (amount, text) => expect(amountInWords(amount)).toBe(text));

  it('says how the bill stands', () => {
    const status = (paid: number, balance: number, bookingStatus: 'Completed' | 'Cancelled' = 'Completed') =>
      billStatus({ bookingStatus }, { paid, balance }).label;
    expect(status(0, 500)).toBe('Unpaid');
    expect(status(200, 300)).toBe('Part paid');
    expect(status(500, 0)).toBe('Paid');
    expect(status(600, -100)).toBe('Refund due');
    expect(status(200, 300, 'Cancelled')).toBe('Cancelled');
  });
});
