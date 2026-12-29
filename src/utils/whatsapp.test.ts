import { afterEach, describe, expect, it, vi } from 'vitest';
import { pdfOf } from '../billing/pdf';
import { sendFile } from './whatsapp';

const file = new File(['%PDF'], 'Bill.pdf', { type: 'application/pdf' });
const stubs = (coarse: boolean, share: () => Promise<void>) => {
  const open = vi.fn(() => ({ opener: window }));
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  vi.stubGlobal('open', open);
  vi.stubGlobal('matchMedia', () => ({ matches: coarse }));
  vi.stubGlobal('navigator', { canShare: () => true, share });
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:bill', revokeObjectURL: () => undefined }));
  return { open, click };
};

describe('sending a bill on WhatsApp', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shares the PDF itself with the message on a phone', async () => {
    const share = vi.fn(async () => undefined);
    const { open, click } = stubs(true, share);
    expect(await sendFile(file, '90000 12345', 'Paid ₹500 & done')).toBe('shared');
    expect(share).toHaveBeenCalledWith({ files: [file], text: 'Paid ₹500 & done' });
    expect(open).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });

  it('does nothing more when the share screen is closed', async () => {
    const { open } = stubs(true, () => Promise.reject(new DOMException('Closed', 'AbortError')));
    expect(await sendFile(file, '90000 12345', 'Paid ₹500 & done')).toBe('cancelled');
    expect(open).not.toHaveBeenCalled();
  });

  it("downloads the PDF and opens the customer's chat on a computer", async () => {
    const { open, click } = stubs(false, async () => undefined);
    expect(await sendFile(file, '90000 12345', 'Paid ₹500 & done')).toBe('chat opened');
    expect(click).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledWith(
      'https://wa.me/919000012345?text=Paid%20%E2%82%B9500%20%26%20done',
      '_blank',
    );
  });
});

describe('the PDF file', () => {
  it('says where each part starts, so every reader opens it', () => {
    const jpeg = new Uint8Array([255, 216, 0, 200, 255, 217]);
    const bytes = pdfOf({ jpeg, pixelWidth: 10, pixelHeight: 20, pageWidth: 595, pageHeight: 842 });
    const text = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
    const table = Number(/startxref\n(\d+)/.exec(text)?.[1]);
    expect(text.slice(table, table + 4)).toBe('xref');
    const starts = [...text.matchAll(/^(\d{10}) 00000 n /gm)].map((match) => Number(match[1]));
    expect(starts).toHaveLength(5);
    starts.forEach((start, index) => expect(text.slice(start).startsWith(`${index + 1} 0 obj`)).toBe(true));
    expect(text).toContain(`/Length ${jpeg.length} >>`);
  });
});
