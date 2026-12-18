import { afterAll, describe, expect, test } from 'bun:test';

import { AdminService } from '@/internal/domains/admin/service';
import { AssignmentRepository } from '@/internal/domains/assignments/repository';
import { AuthService } from '@/internal/domains/auth/service';
import { IssueRepository } from '@/internal/domains/issues/repository';
import { RouteRepository } from '@/internal/domains/routes/repository';
import { TruckRepository } from '@/internal/domains/trucks/repository';
import { UserRepository } from '@/internal/domains/users/repository';
import { loadConfig } from '@/internal/shared/config/config';
import { Database } from '@/internal/shared/database/database';
import { EmailService } from '@/internal/shared/services/email';
import { OsrmClient } from '@/internal/shared/services/osrm';
import { organizationScope } from '@/internal/shared/tenancy/scope';

import { createTestRoute } from './utils';

const config = loadConfig();
const db = new Database(config.database);
const authService = new AuthService({ config, db, emailService: new EmailService(config.email) });

function adminWith(osrm: OsrmClient) {
  return new AdminService({
    truckRepo: new TruckRepository(db),
    routeRepo: new RouteRepository(db),
    assignmentRepo: new AssignmentRepository(db),
    issueRepo: new IssueRepository(db),
    userRepo: new UserRepository(db),
    authService,
    osrm,
  });
}

async function scratchOwner(admin: AdminService) {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const org = await db.query<{ id: string }>(
    `INSERT INTO organization (id, name, slug) VALUES (gen_random_uuid(), 'Path Org', $1) RETURNING id`,
    [`path-org-${stamp}`],
  );
  const organizationId = org.rows[0]?.id ?? '';
  const user = await admin.createDriver(
    { name: 'Path Owner', email: `path-${stamp}@test.com`, password: 'path-password-123' },
    organizationId,
  );
  return { scope: organizationScope(organizationId), userId: user.id };
}

async function storedPath(routeId: string): Promise<[number, number][]> {
  const { rows } = await db.query<{ geojson: string }>(
    `SELECT ST_AsGeoJSON(path) AS geojson FROM route WHERE id = $1`,
    [routeId],
  );
  return (JSON.parse(rows[0]?.geojson ?? '{}') as { coordinates: [number, number][] }).coordinates;
}

afterAll(async () => {
  await db.close();
});

describe('AdminService.createRoute path', () => {
  test('stores the street geometry OSRM returns, not a line between the stops', async () => {
    const corner: [number, number] = [-77.045, -12.04];
    const osrm = {
      route: async () => ({
        distanceM: 1,
        durationS: 1,
        legDurationsS: [1],
        geometry: { type: 'LineString' as const, coordinates: [[-77.04, -12.04], corner, [-77.03, -12.05]] },
      }),
    } as unknown as OsrmClient;
    const admin = adminWith(osrm);
    const { scope, userId } = await scratchOwner(admin);

    const created = await admin.createRoute(scope, createTestRoute(), userId);

    expect(await storedPath(created.id)).toContainEqual(corner);
  });

  test('keeps the straight line through the stops when OSRM is not configured', async () => {
    const admin = adminWith(new OsrmClient({ osrmUrl: undefined, osrmHeaders: {} }));
    const { scope, userId } = await scratchOwner(admin);

    const created = await admin.createRoute(scope, createTestRoute(), userId);

    expect(await storedPath(created.id)).toEqual([
      [-77.04, -12.04],
      [-77.04, -12.04],
      [-77.03, -12.05],
    ]);
  });
});
