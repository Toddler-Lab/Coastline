import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 } as const;
const DUMMY_SALT = '00000000000000000000000000000000';
const DUMMY_HASH =
  '00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000';

const TEMP_PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function deriveScrypt(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = await deriveScrypt(password, salt);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  stored: string | null | undefined,
): Promise<boolean> {
  const parts = stored?.split('$') ?? [];
  const validFormat =
    parts.length === 3 &&
    parts[0] === 'scrypt' &&
    /^[0-9a-f]{32}$/.test(parts[1] ?? '') &&
    /^[0-9a-f]{128}$/.test(parts[2] ?? '');

  const salt = validFormat ? parts[1]! : DUMMY_SALT;
  const expectedHex = validFormat ? parts[2]! : DUMMY_HASH;

  const derived = await deriveScrypt(password, salt);
  const expected = Buffer.from(expectedHex, 'hex');

  if (derived.length !== expected.length) {
    return false;
  }
  const matches = timingSafeEqual(derived, expected);
  return validFormat && matches;
}

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function generateSessionTokens(): {
  rawToken: string;
  tokenHash: string;
  csrfToken: string;
} {
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const csrfToken = randomBytes(32).toString('hex');
  return { rawToken, tokenHash, csrfToken };
}

export function generateTemporaryPassword(length = 12): string {
  const bytes = randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += TEMP_PASSWORD_ALPHABET[bytes[i]! % TEMP_PASSWORD_ALPHABET.length]!;
  }
  return result;
}
