import { studioLines } from '../data/studio';
import type { Bill, Lead } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { billTotals } from './bill';
import { amountInWords, billStatus } from './billText';
import { pdfOf } from './pdf';

/** A4, in points. A bill with many lines gets a longer page. */
const WIDTH = 595;
const HEIGHT = 842;
/** Pixels to a point: sharp when zoomed or printed, and still a small file to send. */
const SCALE = 2.5;
const LEFT = 48;
const RIGHT = WIDTH - LEFT;
const BAND = 104;
/** How wide the sums are, and how high the foot is. */
const SUMS = 210;
const FOOT = 120;

const HEADING = "'Inter Variable', Arial, sans-serif";
const BODY = "'Source Sans 3 Variable', 'Segoe UI', sans-serif";
const INK = '#101010';
const MUTED = '#666666';
const LINE = '#e8e4e0';
const BRAND = '#de7622';
/** The orange, dark enough to read in small letters */
const BRAND_TEXT = '#a8540f';
const TONES = {
  good: { strong: '#1e6b3d', soft: '#e5f3ea' },
  warm: { strong: '#8a4308', soft: '#fcefe4' },
  bad: { strong: '#b3261e', soft: '#fbe9e7' },
} as const;

function loadLogo(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The logo did not load'));
    image.src = '/img/logo-light.png';
  });
}

/** Breaks text into lines that fit, inside a word only when the word alone is too long. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const fits = (line: string) => context.measureText(line).width <= width;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (fits(longer)) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const letter of word) {
      if (line && !fits(line + letter)) {
        lines.push(line);
        line = '';
      }
      line += letter;
    }
  }
  return [...lines, line];
}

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

const fileName = ({ leadId, customerName }: Lead) =>
  `Bill ${leadId} ${customerName}`.replace(/[\\/:*?"<>|]/g, ' ').trim() + '.pdf';

/** The saved bill as a PDF, with the logo and the same figures as on screen. */
export async function billPdf(lead: Lead, bill: Bill): Promise<File> {
  const [logo] = await Promise.all([
    loadLogo(),
    ...[`600 16px ${HEADING}`, `700 26px ${HEADING}`, `400 12px ${BODY}`, `600 12px ${BODY}`, `700 15px ${BODY}`].map((font) =>
      document.fonts.load(font, 'Bill ₹'),
    ),
  ]);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the bill');
  const height = paint(context, logo, lead, bill, HEIGHT);
  // Setting the size clears the first try, which was only to measure
  canvas.width = Math.round(WIDTH * SCALE);
  canvas.height = Math.round(height * SCALE);
  context.scale(SCALE, SCALE);
  paint(context, logo, lead, bill, height);

  const picture = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The bill could not be drawn'))),
      'image/jpeg',
      0.92,
    ),
  );
  const pdf = pdfOf({
    jpeg: new Uint8Array(await picture.arrayBuffer()),
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
    pageWidth: WIDTH,
    pageHeight: height,
  });
  return new File([pdf], fileName(lead), { type: 'application/pdf' });
}
