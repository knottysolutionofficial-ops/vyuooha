import {
  BAND, BODY, BRAND, BRAND_TEXT, drawnPdf, HEADING, INK, LEFT, LINE, MUTED, RIGHT, TONES, WIDTH, wrap,
} from '../billing/drawnPdf';
import { amountInWords } from '../billing/billText';
import { STUDIO, studioLines } from '../data/studio';
import { formatDate } from '../utils/dates';
import { signedRupees } from '../utils/money';
import { payslipLines, type Payslip } from './attendance';

export const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

function paint(context: CanvasRenderingContext2D, logo: HTMLImageElement, slip: Payslip, height: number): number {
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
  const box = (x: number, y: number, width: number, high: number, color: string, round = 0) => {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, width, high, round);
    context.fill();
  };
  const strong = `600 12px ${BODY}`;

  box(0, 0, WIDTH, height, '#ffffff');
  box(0, 0, WIDTH, BAND, INK);
  box(0, BAND, WIDTH, 4, BRAND);
  const logoHeight = 60;
  context.drawImage(logo, LEFT, (BAND - logoHeight) / 2, (logoHeight * logo.naturalWidth) / logo.naturalHeight, logoHeight);
  write('SALARY SLIP', RIGHT, 52, { font: `700 26px ${HEADING}`, color: '#ffffff', right: true });
  write(monthName(slip.month), RIGHT, 72, { font: `400 13px ${BODY}`, color: '#ffffff', right: true });

  let y = BAND + 44;
  context.font = `600 16px ${HEADING}`;
  for (const line of wrap(context, slip.name, RIGHT - LEFT)) {
    write(line, LEFT, y, { font: `600 16px ${HEADING}` });
    y += 20;
  }
  write([slip.role, slip.branch].filter(Boolean).join(', '), LEFT, y, { color: MUTED });
  write(`Given on ${formatDate(slip.givenOn)}`, RIGHT, y, { color: MUTED, right: true });
  y += 36;

  const table = (title: string, rows: readonly { label: string; value: string }[]) => {
    write(title.toUpperCase(), LEFT, y, { font: `600 9px ${BODY}`, color: BRAND_TEXT });
    y += 8;
    for (const { label, value } of rows) {
      y += 14;
      write(label, LEFT, y, { color: MUTED });
      write(value, RIGHT, y, { font: strong, right: true });
      y += 7;
      box(LEFT, y, RIGHT - LEFT, 1, LINE);
    }
    y += 34;
  };
  const { days, money } = payslipLines(slip);
  table('Attendance', days.map(({ label, value }) => ({ label, value: String(value) })));
  table('Salary', [
    ...money.map(({ label, value }) => ({ label, value: signedRupees(value) })),
  ]);

  y -= 14;
  box(LEFT, y, RIGHT - LEFT, 40, TONES.good.soft, 6);
  const total = { font: `700 15px ${BODY}`, color: TONES.good.strong };
  write('Net salary', LEFT + 12, y + 25, total);
  write(signedRupees(slip.pay.payable), RIGHT - 12, y + 25, { ...total, right: true });
  y += 62;
  write(amountInWords(slip.pay.payable), LEFT, y);
  y += 20;
  write(`One working day is ${signedRupees(slip.pay.day)}: the salary divided by the days of the month without the week offs.`, LEFT, y, {
    font: `400 10px ${BODY}`,
    color: MUTED,
  });

  const foot = [
    ...(slip.branch ? studioLines(slip.branch) : [STUDIO.name]),
    'This is a computer-generated salary slip and needs no signature.',
  ];
  const needed = Math.max(842, y + 100);
  y = needed - 84;
  box(LEFT, y, RIGHT - LEFT, 1.5, BRAND);
  y += 20;
  context.font = `400 10px ${BODY}`;
  for (const line of foot.flatMap((text) => wrap(context, text, RIGHT - LEFT))) {
    write(line, LEFT, y, { font: `400 10px ${BODY}`, color: MUTED });
    y += 14;
  }
  return needed;
}

export const payslipPdf = (slip: Payslip): Promise<File> =>
  drawnPdf(`Salary slip ${monthName(slip.month)} ${slip.name}`, (context, logo, height) =>
    paint(context, logo, slip, height),
  );
