import { beforeAll, describe, expect, test } from 'bun:test';

import type * as SignInFlow from '../src/features/auth/sign-in-flow';
import { FAKE_API_BASE_URL, SIGNED_SESSION_TOKEN } from './fake-api';

describe('validateStaffMembership', () => {
  let validateStaffMembership: (typeof SignInFlow)['validateStaffMembership'];
  let VERIFICATION_FAILED_MESSAGE: string;

  beforeAll(async () => {
    // `lib/env.ts` reads API_BASE_URL at import time, so `sign-in-flow.ts` must load only after
    // `fake-api.ts` has pointed it at the shared fake API. The tests still pass the URL
    // explicitly so they target the fake regardless of what `env.ts` cached.
    ({ validateStaffMembership, VERIFICATION_FAILED_MESSAGE } = await import('../src/features/auth/sign-in-flow'));
  });

  test('a lookup outage fails sign-in instead of reading as an unauthorized user', async () => {
    await expect(validateStaffMembership('outage-token', FAKE_API_BASE_URL)).rejects.toThrow(
      VERIFICATION_FAILED_MESSAGE,
    );
  });

  test('a user with no municipality is refused', async () => {
    await expect(validateStaffMembership('non-member-token', FAKE_API_BASE_URL)).rejects.toThrow(
      'No tienes permiso para acceder a esta aplicación.',
    );
  });

  test('an owner passes', async () => {
    await expect(validateStaffMembership('owner-token', FAKE_API_BASE_URL)).resolves.toBeUndefined();
  });
});

describe('performSignInRequest', () => {
  test('returns the signed bearer token, not the cookie meant for the API origin', async () => {
    const { performSignInRequest } = await import('../src/features/auth/sign-in-flow');
    const credentials = { email: 'owner@example.com', password: 'secret-password' };

    await expect(performSignInRequest(credentials, FAKE_API_BASE_URL)).resolves.toBe(SIGNED_SESSION_TOKEN);
  });
});
