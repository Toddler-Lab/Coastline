import { describe, expect, it } from 'vitest';
import {
  generateSessionTokens,
  generateTemporaryPassword,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './password.util';

describe('password.util', () => {
  it('hashes and verifies a password with scrypt', async () => {
    const hash = await hashPassword('Coastline123!');
    expect(hash).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    await expect(verifyPassword('Coastline123!', hash)).resolves.toBe(true);
    await expect(verifyPassword('WrongPassword!', hash)).resolves.toBe(false);
  });

  it('produces unique random salts for identical passwords', async () => {
    const h1 = await hashPassword('SamePass123!');
    const h2 = await hashPassword('SamePass123!');
    expect(h1).not.toBe(h2);
  });

  it('rejects null or malformed stored hashes safely', async () => {
    await expect(verifyPassword('Coastline123!', null)).resolves.toBe(false);
    await expect(verifyPassword('Coastline123!', 'not-a-valid-hash')).resolves.toBe(false);
  });

  it('generates opaque session tokens and deterministic SHA-256 hashes', () => {
    const tokens = generateSessionTokens();
    expect(tokens.rawToken.length).toBeGreaterThanOrEqual(32);
    expect(tokens.tokenHash).toBe(hashSessionToken(tokens.rawToken));
    expect(tokens.csrfToken).toMatch(/^[0-9a-f]{64}$/);
  });

  it('generates temporary passwords without ambiguous characters', () => {
    const temp = generateTemporaryPassword(12);
    expect(temp).toHaveLength(12);
    expect(temp).not.toMatch(/[0O1Il]/);
  });
});
