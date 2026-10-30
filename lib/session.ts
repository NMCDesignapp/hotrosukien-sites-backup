// Edge-compatible session utilities (Web Crypto API — works in both
// Next.js Edge middleware and Node.js API routes)

export const AUTH_COOKIE_NAME = 'auth_session';
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): ArrayBuffer {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    throw new Error('Invalid hex signature');
  }
  const buffer = new ArrayBuffer(hex.length / 2);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return buffer;
}

async function getHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function createSessionToken(): Promise<string> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET must contain at least 32 characters');
  }
  const expiry = Date.now() + SESSION_DURATION_MS;
  const payload = String(expiry);
  const key = await getHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${toHex(sig)}`;
}

export async function verifySessionToken(token: string): Promise<boolean> {
  try {
    const dotIdx = token.indexOf('.');
    if (dotIdx === -1) return false;
    const expiryStr = token.slice(0, dotIdx);
    const sigHex = token.slice(dotIdx + 1);
    const expiry = Number(expiryStr);
    if (isNaN(expiry) || expiry < Date.now()) return false;
    const secret = process.env.SESSION_SECRET;
    if (!secret || secret.length < 32) return false;
    const key = await getHmacKey(secret);
    const sigBytes = fromHex(sigHex);
    return await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(expiryStr));
  } catch {
    return false;
  }
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge,
  };
}
