import { pdfOf } from './pdf';

/** A4, in points. A page with many lines gets longer. */
export const WIDTH = 595;
export const HEIGHT = 842;
/** Pixels to a point: sharp when zoomed or printed, and still a small file to send. */
const SCALE = 2.5;
export const LEFT = 48;
export const RIGHT = WIDTH - LEFT;
export const BAND = 104;

export const HEADING = "'Inter Variable', Arial, sans-serif";
export const BODY = "'Source Sans 3 Variable', 'Segoe UI', sans-serif";
export const INK = '#101010';
export const MUTED = '#666666';
export const LINE = '#e8e4e0';
export const BRAND = '#de7622';
/** The orange, dark enough to read in small letters */
export const BRAND_TEXT = '#a8540f';
export const TONES = {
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
export function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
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

/** One page drawn on a canvas and saved as a PDF. `paint` returns how long the page has to be. */
export async function drawnPdf(
  name: string,
  paint: (context: CanvasRenderingContext2D, logo: HTMLImageElement, height: number) => number,
): Promise<File> {
  const [logo] = await Promise.all([
    loadLogo(),
    ...[`600 16px ${HEADING}`, `700 26px ${HEADING}`, `400 12px ${BODY}`, `600 12px ${BODY}`, `700 15px ${BODY}`].map((font) =>
      document.fonts.load(font, 'Bill ₹'),
    ),
  ]);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the page');
  const height = paint(context, logo, HEIGHT);
  // Setting the size clears the first try, which was only to measure
  canvas.width = Math.round(WIDTH * SCALE);
  canvas.height = Math.round(height * SCALE);
  context.scale(SCALE, SCALE);
  paint(context, logo, height);

  const picture = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The page could not be drawn'))),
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
  return new File([pdf], `${name.replace(/[\\/:*?"<>|]/g, ' ').trim()}.pdf`, { type: 'application/pdf' });
}
