import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { HTTP_STATUS } from './config';
import { TestClient } from './helpers/client';
import { Database } from './helpers/database';
import { locationBatch } from './helpers/location';
import { type Fixture, Tenancy } from './helpers/tenancy';

interface TruckRow {
  id: string;
  lat: number | null;
}

const TEN_MINUTES_MS = 600_000;
const ONE_HOUR_MS = 3_600_000;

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

async function send(...fixes: Parameters<typeof locationBatch>) {
  const response = await client.post('/driver/location', locationBatch(...fixes), fx.a.driver.headers);
  expect(response.status).toBe(HTTP_STATUS.OK);
}

async function currentLat(): Promise<number | null> {
  const trucks = await tenancy.list<TruckRow>('/admin/trucks', fx.a.owner);
  return trucks.find((truck) => truck.id === fx.a.truckId)?.lat ?? null;
}

describe('POST /driver/location', () => {
  test('a late batch of older fixes lands in the history without moving the truck back', async () => {
    const now = Date.now();
    const fresh = fx.a.center.lat + 0.002;
    const stale = fx.a.center.lat + 0.009;

    await send({ lat: fresh, lng: fx.a.center.lng, recorded_at: new Date(now).toISOString() });
    await send({ lat: stale, lng: fx.a.center.lng, recorded_at: new Date(now - TEN_MINUTES_MS).toISOString() });

    expect(await currentLat()).toBe(fresh);
    const history = await db.query<{ recorded_at: Date }>(
      'SELECT recorded_at FROM truck_location_history WHERE truck_id = $1 AND lat = $2',
      [fx.a.truckId, stale],
    );
    expect(history).toHaveLength(1);
  });

  test('a fix stamped ahead of the server clock does not hold back later fixes', async () => {
    const ahead = fx.a.center.lat + 0.004;
    const next = fx.a.center.lat + 0.005;

    await send({ lat: ahead, lng: fx.a.center.lng, recorded_at: new Date(Date.now() + ONE_HOUR_MS).toISOString() });
    await send({ lat: next, lng: fx.a.center.lng });

    expect(await currentLat()).toBe(next);
  });

  test('the newest fix of a batch becomes the current position, whatever its place in the batch', async () => {
    const now = Date.now();
    const newest = fx.a.center.lat + 0.007;

    await send(
      { lat: newest, lng: fx.a.center.lng, recorded_at: new Date(now).toISOString() },
      { lat: fx.a.center.lat + 0.006, lng: fx.a.center.lng, recorded_at: new Date(now - 5_000).toISOString() },
    );

    expect(await currentLat()).toBe(newest);
  });
});
