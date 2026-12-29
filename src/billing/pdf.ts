/** Page sizes are in points, 72 to an inch. */
export interface PdfPicture {
  jpeg: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  pageWidth: number;
  pageHeight: number;
}

/** A PDF with one page that is one JPEG picture. A picture keeps the ₹ sign, the fonts and the logo
    right on every phone, without a PDF library. */
export function pdfOf({ jpeg, pixelWidth, pixelHeight, pageWidth, pageHeight }: PdfPicture): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const starts: number[] = [];
  let length = 0;
  const add = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (...body: (string | Uint8Array)[]) => {
    starts.push(length);
    add(`${starts.length} 0 obj\n`);
    body.forEach(add);
    add('\nendobj\n');
  };

  const draw = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Bill Do Q`;
  add('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}]`,
    ' /Resources << /XObject << /Bill 4 0 R >> >> /Contents 5 0 R >>',
  );
  object(
    `<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight}`,
    ` /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    jpeg,
    '\nendstream',
  );
  object(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);

  const table = length;
  add(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n`);
  starts.forEach((start) => add(`${String(start).padStart(10, '0')} 00000 n \n`));
  add(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);

  const file = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}
