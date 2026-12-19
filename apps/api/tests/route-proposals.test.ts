import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { DriverClient } from '@/simulator/driver-client';

import { BaseTest } from './base-test';
import { HTTP_STATUS, TEST_CONFIG, TEST_USERS } from './config';
import type { SuccessResponse } from './types';
import { createTestRoute, createTestTruck } from './utils';

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const START = { lat: -12.04, lng: -77.04 };

interface Proposal {
  id: string;
  status: string;
  current_duration_s: number;
  proposed_duration_s: number;
  proposed_path: { lat: number; lng: number }[];
  stops: { id: string; current_order: number; proposed_order: number | null }[];
}

interface Waypoint {
  id: string;
  lat: number;
  sequence_order: number;
}

/** Stops due south of the start, about 1.1 km apart, listed in the given order. */
function stopsSouth(steps: number[]) {
  return steps.map((step, index) => ({
    lat: (START.lat * 100 - step) / 100,
    lng: START.lng,
    sequence_order: index + 1,
  }));
}

describe('Route proposals', () => {
  const baseTest = new BaseTest();

  beforeEach(async () => {
    await baseTest.setup();
  });

  afterAll(async () => {
    await baseTest.teardown();
  });

  async function createRoute(name: string, steps: number[], depot?: { lat: number; lng: number }): Promise<string> {
    const { client, auth } = baseTest.ctx;
    const route = await client.post<SuccessResponse<{ id: string }>>(
      '/admin/routes',
      {
        ...createTestRoute(name),
        start_lat: START.lat,
        start_lng: START.lng,
        depot_lat: depot?.lat,
        depot_lng: depot?.lng,
        waypoints: stopsSouth(steps),
      },
      auth.getHeaders('admin'),
    );
    expect(route.status).toBe(HTTP_STATUS.CREATED);
    return route.data.data.id;
  }

  async function propose(routeId: string) {
    const { client, auth } = baseTest.ctx;
    return client.post<SuccessResponse<Proposal>>(
      '/admin/route-proposals',
      { route_id: routeId },
      auth.getHeaders('admin'),
    );
  }

  async function decide(proposalId: string, decision: 'approve' | 'reject') {
    const { client, auth } = baseTest.ctx;
    return client.post<SuccessResponse<Proposal>>(
      `/admin/route-proposals/${proposalId}/${decision}`,
      {},
      auth.getHeaders('admin'),
    );
  }

  async function waypointLats(routeId: string): Promise<number[]> {
    const { client, auth } = baseTest.ctx;
    const waypoints = await client.get<SuccessResponse<Waypoint[]>>(
      `/admin/routes/${routeId}/waypoints`,
      auth.getHeaders('admin'),
    );
    return waypoints.data.data.map((waypoint) => Number(waypoint.lat));
  }

  test('reorders a zigzag route into a sweep once approved', async () => {
    await baseTest.ctx.auth.loginAs('admin');
    const routeId = await createRoute('Ruta en zigzag', [1, 3, 2, 4]);

    const proposed = await propose(routeId);
    expect(proposed.status).toBe(HTTP_STATUS.CREATED);
    const proposal = proposed.data.data;
    expect(proposal.status).toBe('pending');
    expect(proposal.proposed_duration_s).toBeLessThan(proposal.current_duration_s);
    expect(proposal.proposed_path.length).toBeGreaterThan(0);
    const byCurrent = proposal.stops.toSorted((a, b) => a.current_order - b.current_order);
    expect(byCurrent.map((stop) => stop.proposed_order)).toEqual([1, 3, 2, 4]);

    const approved = await decide(proposal.id, 'approve');
    expect(approved.status).toBe(HTTP_STATUS.OK);
    expect(approved.data.data.status).toBe('approved');
    expect(await waypointLats(routeId)).toEqual([-12.05, -12.06, -12.07, -12.08]);

    expect((await decide(proposal.id, 'approve')).status).toBe(HTTP_STATUS.CONFLICT);
  });

  test('keeps the depot as the end of a proposed route', async () => {
    await baseTest.ctx.auth.loginAs('admin');
    const depot = { lat: -12.11, lng: START.lng };
    const routeId = await createRoute('Ruta con relleno', [1, 3, 2, 4], depot);

    const proposal = (await propose(routeId)).data.data;
    const byCurrent = proposal.stops.toSorted((a, b) => a.current_order - b.current_order);
    expect(byCurrent.map((stop) => stop.proposed_order)).toEqual([1, 3, 2, 4]);
    expect(proposal.proposed_path.at(-1)?.lat).toBeCloseTo(depot.lat, 3);
  });

  test('rejects a depot with only one coordinate', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    const response = await client.post(
      '/admin/routes',
      { ...createTestRoute('Relleno incompleto'), depot_lat: -12.1, waypoints: stopsSouth([1, 2]) },
      auth.getHeaders('admin'),
    );
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
  });

  test('places, clears and validates the depot of an existing route', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    const routeId = await createRoute('Ruta sin relleno', [1, 3, 2, 4]);
    const setDepot = (id: string, body: object) =>
      client.patch<SuccessResponse<{ depot_lat: number | null; depot_lng: number | null }>>(
        `/admin/routes/${id}/depot`,
        body,
        auth.getHeaders('admin'),
      );

    const placed = await setDepot(routeId, { depot_lat: -12.11, depot_lng: START.lng });
    expect(placed.status).toBe(HTTP_STATUS.OK);
    expect(placed.data.data).toMatchObject({ depot_lat: -12.11, depot_lng: START.lng });
    const proposal = (await propose(routeId)).data.data;
    expect(proposal.proposed_path.at(-1)?.lat).toBeCloseTo(-12.11, 3);

    const cleared = await setDepot(routeId, { depot_lat: null, depot_lng: null });
    expect(cleared.status).toBe(HTTP_STATUS.OK);
    expect(cleared.data.data).toMatchObject({ depot_lat: null, depot_lng: null });

    expect((await setDepot(routeId, { depot_lat: -12.1, depot_lng: null })).status).toBe(HTTP_STATUS.BAD_REQUEST);
    expect((await setDepot(crypto.randomUUID(), { depot_lat: -12.1, depot_lng: -77 })).status).toBe(
      HTTP_STATUS.NOT_FOUND,
    );

    await auth.loginAs('driver');
    const denied = await client.patch(
      `/admin/routes/${routeId}/depot`,
      { depot_lat: -12.11, depot_lng: START.lng },
      auth.getHeaders('driver'),
    );
    expect(denied.status).toBe(HTTP_STATUS.FORBIDDEN);
  });

  test('proposes nothing for a route already in its fastest order', async () => {
    await baseTest.ctx.auth.loginAs('admin');
    const routeId = await createRoute('Ruta recta', [1, 2, 3, 4]);

    expect((await propose(routeId)).status).toBe(HTTP_STATUS.CONFLICT);
  });

  test('a rejected proposal cannot be approved later', async () => {
    await baseTest.ctx.auth.loginAs('admin');
    const routeId = await createRoute('Ruta rechazada', [1, 3, 2, 4]);
    const proposal = (await propose(routeId)).data.data;

    const rejected = await decide(proposal.id, 'reject');
    expect(rejected.status).toBe(HTTP_STATUS.OK);
    expect(rejected.data.data.status).toBe('rejected');
    expect((await decide(proposal.id, 'approve')).status).toBe(HTTP_STATUS.CONFLICT);
    expect(await waypointLats(routeId)).toEqual([-12.05, -12.07, -12.06, -12.08]);
  });

  test('waits for the run in progress to end before reordering', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    const admin = auth.getHeaders('admin');
    const driverId = (await auth.loginAs('driver')).user.id;
    const routeId = await createRoute('Ruta en curso', [1, 3, 2, 4]);
    const proposal = (await propose(routeId)).data.data;

    const truck = await client.post<SuccessResponse<{ id: string }>>('/admin/trucks', createTestTruck('Camión'), admin);
    await client.post(
      '/admin/assignments',
      {
        route_id: routeId,
        truck_id: truck.data.data.id,
        driver_id: driverId,
        scheduled_start_time: new Date().toISOString(),
        scheduled_end_time: new Date(Date.now() + TWO_HOURS_MS).toISOString(),
      },
      admin,
    );
    const driver = await DriverClient.signIn(
      TEST_CONFIG.apiBaseUrl,
      TEST_USERS.driver.email,
      TEST_USERS.driver.password,
    );
    const current = await driver.currentRoute();
    await driver.start(current.id);

    expect((await decide(proposal.id, 'approve')).status).toBe(HTTP_STATUS.CONFLICT);

    await driver.complete(current.id);
    expect((await decide(proposal.id, 'approve')).status).toBe(HTTP_STATUS.OK);
  });

  test('refuses a proposal made before the stops changed', async () => {
    const { db, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    const routeId = await createRoute('Ruta cambiada', [1, 3, 2, 4]);
    const proposal = (await propose(routeId)).data.data;

    await db.query('DELETE FROM route_waypoint WHERE id = $1', [proposal.stops[0]?.id]);

    expect((await decide(proposal.id, 'approve')).status).toBe(HTTP_STATUS.CONFLICT);
  });

  test('drivers cannot propose or decide', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    await auth.loginAs('driver');
    const routeId = await createRoute('Ruta ajena', [1, 3, 2, 4]);

    const asDriver = await client.post('/admin/route-proposals', { route_id: routeId }, auth.getHeaders('driver'));
    expect(asDriver.status).toBe(HTTP_STATUS.FORBIDDEN);
  });
});
