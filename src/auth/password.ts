export const MIN_PASSWORD_LENGTH = 6;

/** A salted hash, both parts as hex. The password itself is never kept. */
export interface StoredPassword {
  salt: string;
  hash: string;
}

const ITERATIONS = 210_000;

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

async function derive(password: string, salt: string): Promise<string> {
  const encode = (text: string) => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encode(salt), iterations: ITERATIONS },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

/** For the demo only. With a backend, the server hashes and checks passwords, not the browser. */
export async function hashPassword(password: string): Promise<StoredPassword> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await derive(password, salt) };
}

export async function matchesPassword(password: string, stored: StoredPassword): Promise<boolean> {
  return (await derive(password, stored.salt)) === stored.hash;
}
