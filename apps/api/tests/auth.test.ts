import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { BaseTest } from './base-test';
import { TEST_CONFIG, TEST_USERS } from './config';

describe('Authentication', () => {
  const baseTest = new BaseTest();

  beforeEach(async () => {
    await baseTest.setup();
  });

  afterAll(async () => {
    await baseTest.teardown();
  });

  test('admin user can log in with correct role', async () => {
    const session = await baseTest.ctx.auth.loginAs('admin');

    expect(session.user.email).toBe(TEST_USERS.admin.email);
    expect(session.member?.role).toBe('owner');
  });

  test('driver user can log in with correct role', async () => {
    const session = await baseTest.ctx.auth.loginAs('driver');

    expect(session.user.email).toBe(TEST_USERS.driver.email);
    expect(session.member?.role).toBe('driver');
  });

  test('citizen user can log in without membership', async () => {
    const session = await baseTest.ctx.auth.loginAs('citizen');

    expect(session.user.email).toBe(TEST_USERS.citizen.email);
    expect(session.member).toBeNull();
  });

  test('login fails with invalid credentials', async () => {
    await expect(baseTest.ctx.auth.login('invalid@user.com', 'wrongpassword')).rejects.toThrow();
  });

  describe('bearer token, as the Android apps send it', () => {
    // A native client keeps no cookie jar and sends no Origin header.
    function call(path: string, init: { method?: string; token?: string; body?: unknown } = {}) {
      return fetch(`${TEST_CONFIG.apiBaseUrl}${path}`, {
        method: init.method ?? 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        },
        body: init.body ? JSON.stringify(init.body) : undefined,
      });
    }

    async function signInDriver(): Promise<string> {
      await baseTest.ctx.auth.loginAs('driver');
      const { email, password } = TEST_USERS.driver;
      const signIn = await call('/auth/sign-in/email', { method: 'POST', body: { email, password } });
      const token = signIn.headers.get('set-auth-token');
      expect(signIn.status).toBe(200);
      expect(token).toBeTruthy();
      return token as string;
    }

    test('a driver signs in, picks the municipality and reads the route', async () => {
      const token = await signInDriver();

      const organizations = (await (await call('/auth/organization/list', { token })).json()) as Array<{ id: string }>;
      const setActive = await call('/auth/organization/set-active', {
        method: 'POST',
        token,
        body: { organizationId: organizations[0]?.id },
      });
      expect(setActive.status).toBe(200);

      // The driver has no route today: the 404 comes from the handler, past the driver role check.
      const route = await call('/driver/route/current', { token });
      expect(route.status).toBe(404);
      expect(((await route.json()) as { error: string }).error).toBe('No upcoming or active route found');
    });

    test('the unsigned session id is refused', async () => {
      const token = await signInDriver();
      const sessionId = token.split('.')[0];

      const session = await call('/auth/get-session', { token: sessionId });
      expect(await session.json()).toBeNull();
    });
  });
});
