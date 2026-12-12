import { SignJWT } from 'jose';
import { beforeEach, describe, expect, it } from 'vitest';

import { createSessionToken, verifySessionToken } from '@/lib/session';

const TEST_SECRET = 'test-secret-that-is-at-least-32-chars';
const ALICE_ID = '11111111-1111-4111-8111-111111111111';

function secretKey(secret = TEST_SECRET) {
  return new TextEncoder().encode(secret);
}

beforeEach(() => {
  process.env.JWT_SECRET = TEST_SECRET;
});

describe('session tokens', () => {
  it('round-trips a user id', async () => {
    const token = await createSessionToken(ALICE_ID);

    await expect(verifySessionToken(token)).resolves.toBe(ALICE_ID);
  });

  it('rejects a tampered token', async () => {
    const token = await createSessionToken(ALICE_ID);
    const [header, payload, signature] = token.split('.');
    const tampered = `${header}.${payload}.${signature.slice(0, -2)}xx`;

    await expect(verifySessionToken(tampered)).resolves.toBeNull();
  });

  it('rejects a token signed with a different secret', async () => {
    const foreignToken = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(ALICE_ID)
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(secretKey('a-completely-different-secret-key-32'));

    await expect(verifySessionToken(foreignToken)).resolves.toBeNull();
  });

  it('rejects a subject that is not a UUID', async () => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject('not-a-uuid')
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(secretKey());

    await expect(verifySessionToken(token)).resolves.toBeNull();
  });

  it('rejects unsigned input', async () => {
    await expect(verifySessionToken('definitely-not-a-jwt')).resolves.toBeNull();
    await expect(verifySessionToken('')).resolves.toBeNull();
  });
});
