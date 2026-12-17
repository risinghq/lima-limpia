import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { HTTP_STATUS, TEST_CONFIG } from './config';
import { TestClient } from './helpers/client';
import { Database } from './helpers/database';
import { DEAD_TOKEN, sentPushes } from './helpers/fake-push';
import { locationBatch } from './helpers/location';
import { type Fixture, type Person, Tenancy } from './helpers/tenancy';
import type { SuccessResponse } from './types';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xd9]);
const ONE_MB = 1024 * 1024;

const client = new TestClient();
const db = new Database();
const tenancy = new Tenancy(client, db);

let fx: Fixture;

beforeAll(async () => {
  await db.clean();
  fx = await tenancy.createFixture();
});

afterAll(async () => {
  await db.close();
});

function upload(as: Person, body: Uint8Array, contentType = 'image/jpeg') {
  return fetch(`${TEST_CONFIG.apiBaseUrl}/citizen/photos`, {
    method: 'POST',
    headers: { ...as.headers, 'Content-Type': contentType, Origin: TEST_CONFIG.apiBaseUrl },
    body,
  });
}

/** A point a fraction of the way along fixture A's route, which runs straight from its center. */
function alongRoute(fraction: number) {
  const { lat, lng } = fx.a.center;
  return { lat: lat - 0.005 * fraction, lng: lng + 0.005 * fraction };
}

async function citizenAt(email: string, home: { lat: number; lng: number }, token: string): Promise<Person> {
  const citizen = await tenancy.createCitizen(email);
  expect((await client.put('/citizen/profile/location', home, citizen.headers)).status).toBe(HTTP_STATUS.OK);
  const registered = await client.put('/citizen/push-token', { token, device_type: 'android' }, citizen.headers);
  expect(registered.status).toBe(HTTP_STATUS.OK);
  return citizen;
}

async function driverReportsFromStart() {
  const { lat, lng } = fx.a.center;
  const response = await client.post('/driver/location', locationBatch({ lat, lng }), fx.a.driver.headers);
  expect(response.status).toBe(HTTP_STATUS.OK);
}

describe('Citizen photos', () => {
  test('an uploaded JPEG is served back from its public url', async () => {
    const response = await upload(fx.citizen, JPEG);
    expect(response.status).toBe(201);
    const { data } = (await response.json()) as SuccessResponse<{ id: string; url: string }>;

    const photo = await fetch(data.url);
    expect(photo.status).toBe(HTTP_STATUS.OK);
    expect(photo.headers.get('content-type')).toBe('image/jpeg');
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(JPEG);
  });

  test('a body that is not a JPEG is refused', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect((await upload(fx.citizen, png)).status).toBe(HTTP_STATUS.BAD_REQUEST);
  });

  test('a photo over 1 MB is refused', async () => {
    const large = new Uint8Array(ONE_MB + 1);
    large.set(JPEG);
    expect((await upload(fx.citizen, large)).status).toBe(413);
  });

  test('an unknown photo id is not found, and a malformed one is invalid', async () => {
    const base = `${TEST_CONFIG.apiBaseUrl}/public/photos`;
    expect((await fetch(`${base}/00000000-0000-4000-8000-000000000000`)).status).toBe(HTTP_STATUS.NOT_FOUND);
    expect((await fetch(`${base}/not-a-uuid`)).status).toBe(HTTP_STATUS.BAD_REQUEST);
  });
});

describe('Arrival alert', () => {
  test('a citizen whose home is about 10 minutes ahead of the truck gets one alert per run', async () => {
    // The route takes 90 minutes, so 5% along is about 4 minutes away and halfway is 45.
    await citizenAt('near@alerts.test', alongRoute(0.05), 'near-token');
    await citizenAt('far@alerts.test', alongRoute(0.5), 'far-token');

    await driverReportsFromStart();
    await driverReportsFromStart();

    const tokens = (await sentPushes()).map((push) => push.token);
    expect(tokens.filter((token) => token === 'near-token')).toHaveLength(1);
    expect(tokens).not.toContain('far-token');
  });

  test('a token FCM no longer knows is removed', async () => {
    const citizen = await citizenAt('gone@alerts.test', alongRoute(0.06), DEAD_TOKEN);

    await driverReportsFromStart();

    const rows = await db.query('SELECT 1 FROM push_notification_token WHERE user_id = $1', [citizen.id]);
    expect(rows).toHaveLength(0);
  });

  test('a citizen who removed their token gets no alert', async () => {
    const citizen = await citizenAt('signed-out@alerts.test', alongRoute(0.07), 'signed-out-token');
    const removed = await client.delete('/citizen/push-token/signed-out-token', citizen.headers);
    expect(removed.status).toBe(HTTP_STATUS.OK);

    await driverReportsFromStart();

    expect((await sentPushes()).map((push) => push.token)).not.toContain('signed-out-token');
  });
});
