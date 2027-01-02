import { studioLines } from '../data/studio';
import type { Bill, Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { billTotals } from './bill';
import { amountInWords, billStatus } from './billText';
import {
  BAND, BODY, BRAND, BRAND_TEXT, drawnPdf, HEADING, HEIGHT, INK, LEFT, LINE, MUTED, RIGHT, TONES, WIDTH, wrap,
} from './drawnPdf';

/** How wide the sums are, and how high the foot is. */
const SUMS = 210;
const FOOT = 120;

/** Draws the bill and returns how long the page has to be. */
function paint(
  context: CanvasRenderingContext2D,
  logo: HTMLImageElement,
  lead: Lead,
  bill: Bill,
  height: number,
): number {
  const totals = billTotals(bill);
  const write = (
    text: string,
    x: number,
    y: number,
    { font = `400 12px ${BODY}`, color = INK, right = false } = {},
  ) => {
    context.font = font;
    context.fillStyle = color;
    context.textAlign = right ? 'right' : 'left';
    context.fillText(text, x, y);
  };
  const rule = (y: number, color = LINE, thick = 1) => {
    context.fillStyle = color;
    context.fillRect(LEFT, y, RIGHT - LEFT, thick);
  };
  const strong = `600 12px ${BODY}`;
  const small = `400 10px ${BODY}`;
  const label = (text: string, x: number, y: number) =>
    write(text.toUpperCase(), x, y, { font: `600 9px ${BODY}`, color: BRAND_TEXT });
  const box = (x: number, y: number, width: number, high: number, color: string, round = 0) => {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, width, high, round);
    context.fill();
  };
  const status = billStatus(lead, totals);
  const tone = TONES[status.tone];

  box(0, 0, WIDTH, height, '#ffffff');
  // The logo is orange on transparent, so it needs the dark band
  box(0, 0, WIDTH, BAND, INK);
  box(0, BAND, WIDTH, 4, BRAND);
  const logoHeight = 60;
  const logoWidth = (logoHeight * logo.naturalWidth) / logo.naturalHeight;
  context.drawImage(logo, LEFT, (BAND - logoHeight) / 2, logoWidth, logoHeight);
  write('BILL', RIGHT, 52, { font: `700 26px ${HEADING}`, color: '#ffffff', right: true });
  write(lead.leadId, RIGHT, 72, { font: `400 13px ${BODY}`, color: '#ffffff', right: true });

  // Who it is for, and the facts about the bill
  const top = BAND + 38;
  const facts = RIGHT - SUMS;
  label('Billed to', LEFT, top);
  let y = top + 20;
  const nameFont = `600 16px ${HEADING}`;
  context.font = nameFont;
  for (const line of wrap(context, lead.customerName, facts - LEFT - 24)) {
    write(line, LEFT, y, { font: nameFont });
    y += 19;
  }
  for (const line of [lead.mobile, lead.city ?? ''].filter(Boolean)) {
    write(line, LEFT, y, { color: MUTED });
    y += 16;
  }
  label('Bill details', facts, top);
  let factY = top + 20;
  const fact = (name: string, value: string) => {
    write(name, facts, factY, { color: MUTED });
    write(value, RIGHT, factY, { font: strong, right: true });
    factY += 17;
  };
  fact('Issued', formatDate(toIsoDate(new Date())));
  fact('Branch', lead.branch);
  if (bill.revision > 1) fact('Revision', String(bill.revision));
  write('Status', facts, factY + 2, { color: MUTED });
  const badgeFont = `600 11px ${BODY}`;
  context.font = badgeFont;
  const badge = context.measureText(status.label).width + 20;
  box(RIGHT - badge, factY - 11, badge, 18, tone.soft, 9);
  write(status.label, RIGHT - 10, factY + 2, { font: badgeFont, color: tone.strong, right: true });

  // The services
  y = Math.max(y, factY + 12) + 20;
  const columns = [RIGHT - 184, RIGHT - 98, RIGHT - 12];
  box(LEFT, y, RIGHT - LEFT, 28, INK, 4);
  const headFont = `600 11px ${BODY}`;
  write('#', LEFT + 12, y + 18, { font: headFont, color: '#ffffff' });
  write('Service', LEFT + 36, y + 18, { font: headFont, color: '#ffffff' });
  ['Price', 'Discount', 'Amount'].forEach((title, index) =>
    write(title, columns[index] ?? RIGHT, y + 18, { font: headFont, color: '#ffffff', right: true }),
  );
  y += 28;
  bill.items.forEach(({ description, date, price, discount }, index) => {
    y += 21;
    write(String(index + 1), LEFT + 12, y, { color: MUTED });
    [formatRupees(price), discount > 0 ? formatRupees(discount) : '–', formatRupees(price - discount)].forEach(
      (amount, at) =>
        write(amount, columns[at] ?? RIGHT, y, { right: true, ...(at === 2 ? { font: strong } : {}) }),
    );
    context.font = strong;
    for (const line of wrap(context, description, 215)) {
      write(line, LEFT + 36, y, { font: strong });
      y += 15;
    }
    write(formatDate(date), LEFT + 36, y, { font: `400 11px ${BODY}`, color: MUTED });
    y += 11;
    rule(y);
  });

  // The sums on the right, with the words and the payments beside them
  const under = y + 28;
  y = under;
  const sum = (name: string, amount: string, bold = false) => {
    const font = bold ? `600 14px ${BODY}` : `400 12px ${BODY}`;
    write(name, facts, y, { font, color: bold ? INK : MUTED });
    write(amount, RIGHT - 12, y, { font, right: true });
    y += 19;
  };
  sum('Subtotal', formatRupees(totals.price));
  if (totals.discount > 0) sum('Discount', `−${formatRupees(totals.discount)}`);
  if (totals.offer > 0) sum(`Redeem offer (${bill.offerPercent}%)`, `−${formatRupees(totals.offer)}`);
  box(facts, y - 9, SUMS, 1, LINE);
  y += 9;
  sum('Total', formatRupees(totals.total), true);
  sum('Paid', formatRupees(totals.paid));
  box(facts - 12, y - 8, SUMS + 12, 34, tone.soft, 6);
  const balanceFont = `700 15px ${BODY}`;
  write(totals.balance < 0 ? 'To give back' : 'Balance due', facts, y + 14, {
    font: balanceFont,
    color: tone.strong,
  });
  write(formatRupees(Math.abs(totals.balance)), RIGHT - 12, y + 14, {
    font: balanceFont,
    color: tone.strong,
    right: true,
  });
  y += 26;

  let noteY = under;
  const notes = facts - LEFT - 48;
  label('Total in words', LEFT, noteY);
  noteY += 17;
  context.font = `400 12px ${BODY}`;
  for (const line of wrap(context, amountInWords(totals.total), notes)) {
    write(line, LEFT, noteY);
    noteY += 16;
  }
  if (bill.payments.length > 0) {
    noteY += 14;
    label('Payments received', LEFT, noteY);
    noteY += 17;
    for (const { date, method, amount } of bill.payments) {
      write(`${formatDate(date)}, ${method}`, LEFT, noteY, { color: MUTED });
      write(formatRupees(amount), LEFT + notes, noteY, { right: true });
      noteY += 17;
    }
  }

  // The foot stays at the bottom of the page
  const needed = Math.max(HEIGHT, Math.ceil(Math.max(y, noteY) + 40 + FOOT));
  y = needed - FOOT;
  rule(y, BRAND, 1.5);
  y += 22;
  write('Thank you for choosing Vyuooha.', LEFT, y, { font: `600 13px ${HEADING}` });
  if (bill.revision > 1) {
    write('This bill replaces any bill given earlier.', RIGHT, y, { color: MUTED, right: true });
  }
  y += 18;
  context.font = small;
  for (const line of [
    ...studioLines(lead.branch),
    'This is a computer-generated bill and needs no signature.',
  ].flatMap((text) => wrap(context, text, RIGHT - LEFT))) {
    write(line, LEFT, y, { font: small, color: MUTED });
    y += 14;
  }
  return needed;
}

/** The saved bill as a PDF, with the logo and the same figures as on screen. */
export const billPdf = (lead: Lead, bill: Bill): Promise<File> =>
  drawnPdf(`Bill ${lead.leadId} ${lead.customerName}`, (context, logo, height) =>
    paint(context, logo, lead, bill, height),
  );
