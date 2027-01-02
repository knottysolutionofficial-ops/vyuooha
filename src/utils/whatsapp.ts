/** The chat with an Indian number, with a message ready to send if one is given. */
export const whatsappLink = (number: string, text = '') =>
  `https://wa.me/91${number.replace(/\s/g, '')}${text && `?text=${encodeURIComponent(text)}`}`;

/** Phones can hand a file straight to WhatsApp. On a computer WhatsApp takes files only from its own window. */
export const canShareFiles = () =>
  typeof navigator.canShare === 'function' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // A slow computer may still be reading the file after a second
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type SendResult = 'shared' | 'cancelled' | 'chat opened' | 'chat blocked';

/** Gives the file and a message to the phone's share screen, or downloads it and opens the customer's chat to attach
    it in. No website can attach a file to a WhatsApp chat by itself. */
export async function sendFile(file: File, number: string, text: string): Promise<SendResult> {
  if (canShareFiles() && navigator.canShare({ files: [file], text })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Sharing did not work here, so go on as on a computer
    }
  }
  downloadFile(file);
  const chat = window.open(whatsappLink(number, text), '_blank');
  if (!chat) return 'chat blocked';
  chat.opener = null;
  return 'chat opened';
}
