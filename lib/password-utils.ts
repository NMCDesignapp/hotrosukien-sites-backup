// Node.js-only: password hashing with scrypt (not available in Edge runtime)
// Only used in API route handlers, never in middleware.

import { scrypt, randomBytes, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = await scryptAsync(password, salt, 64) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    const colonIdx = hash.indexOf(':');
    if (colonIdx === -1) return false;
    const salt = hash.slice(0, colonIdx);
    const keyHex = hash.slice(colonIdx + 1);
    const derivedKey = await scryptAsync(password, salt, 64) as Buffer;
    return timingSafeEqual(Buffer.from(keyHex, 'hex'), derivedKey);
  } catch {
    return false;
  }
}
