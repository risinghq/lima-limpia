import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

import { createOpenApiRouter, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';

import type { CitizenService } from '../citizen/service';
import {
  ArrivalSchema,
  ArrivalsQuerySchema,
  PublicDistrictSchema,
  PublicPositionSchema,
  SilentTruckSchema,
  PublicRouteDetailSchema,
  PublicRouteSchema,
} from './schemas';
import type { PublicService } from './service';

// Positions move every few seconds; a short shared cache lets a CDN absorb many viewers of one map.
const POSITIONS_CACHE = 'public, max-age=5, s-maxage=5';

const NETWORK_CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';

const routes = createRoute({
  method: 'get',
  path: '/routes',
  operationId: 'listPublicRoutes',
  tags: ['public'],
  summary: "Every municipality's active routes with their weekly schedule",
  security: [],
  responses: { 200: jsonData(z.array(PublicRouteSchema), 'The routes') },
});

const network = createRoute({
  method: 'get',
  path: '/network',
  operationId: 'getPublicNetwork',
  tags: ['public'],
  summary: 'Every active route with its collection points and schedule, for drawing the whole map at once',
  security: [],
  responses: { 200: jsonData(z.array(PublicRouteDetailSchema), 'The routes') },
});

const districts = createRoute({
  method: 'get',
  path: '/districts',
  operationId: 'listPublicDistricts',
  tags: ['public'],
  summary: 'The limit of every district that has loaded one, for drawing on the map',
  security: [],
  responses: { 200: jsonData(z.array(PublicDistrictSchema), 'The districts') },
});

const route = createRoute({
  method: 'get',
  path: '/routes/{id}',
  operationId: 'getPublicRoute',
  tags: ['public'],
  summary: 'One active route with its collection points and schedule',
  security: [],
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: jsonData(PublicRouteDetailSchema, 'The route'),
    404: jsonError('No active route has this id'),
  },
});

const positions = createRoute({
  method: 'get',
  path: '/positions',
  operationId: 'listPublicPositions',
  tags: ['public'],
  summary: 'Trucks on an active route with a fix from the last ten minutes',
  security: [],
  responses: { 200: jsonData(z.array(PublicPositionSchema), 'The positions') },
});

const silentTrucks = createRoute({
  method: 'get',
  path: '/silent-trucks',
  operationId: 'listSilentTrucks',
  tags: ['public'],
  summary: 'Active runs that began over ten minutes ago and sent no fix in the last ten',
  security: [],
  responses: { 200: jsonData(z.array(SilentTruckSchema), 'The silent trucks') },
});

const arrivals = createRoute({
  method: 'get',
  path: '/arrivals',
  operationId: 'listArrivals',
  tags: ['public'],
  summary: 'When a truck reaches a point, for each active route passing within 200 m',
  security: [],
  request: { query: ArrivalsQuerySchema },
  responses: {
    200: jsonData(z.array(ArrivalSchema), 'The routes passing the point, nearest first'),
    400: validationFailed,
  },
});

const photo = createRoute({
  method: 'get',
  path: '/photos/{id}',
  operationId: 'getPhoto',
  tags: ['public'],
  summary: 'A photo attached to a citizen report',
  security: [],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    200: {
      content: { 'image/jpeg': { schema: z.string().openapi({ type: 'string', format: 'binary' }) } },
      description: 'The JPEG bytes',
    },
    400: validationFailed,
    404: jsonError('No photo has this id'),
  },
});

export function createPublicHandler(
  publicService: PublicService,
  photos: Pick<CitizenService, 'getPhoto'>,
): OpenAPIHono {
  const router = createOpenApiRouter();

  // A photo never changes after upload, so any cache may keep it for good.
  router.openapi(photo, async (c) => {
    const { contentType, content } = await photos.getPhoto(c.req.valid('param').id);
    return c.body(new Uint8Array(content), 200, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
  });

  router.openapi(routes, async (c) => c.json({ data: await publicService.getRoutes() }, 200));

  // Routes change when an admin edits one, so a few minutes of shared cache is safe.
  router.openapi(network, async (c) => {
    c.header('Cache-Control', NETWORK_CACHE);
    return c.json({ data: await publicService.getNetwork() }, 200);
  });

  // Limits change only when a boundary is reloaded.
  router.openapi(districts, async (c) => {
    c.header('Cache-Control', NETWORK_CACHE);
    return c.json({ data: await publicService.getDistricts() }, 200);
  });

  router.openapi(route, async (c) => c.json({ data: await publicService.getRoute(c.req.valid('param').id) }, 200));

  router.openapi(positions, async (c) => {
    const data = (await publicService.getPositions()).map((p) => ({ ...p, recorded_at: p.recorded_at.toISOString() }));
    c.header('Cache-Control', POSITIONS_CACHE);
    return c.json({ data }, 200);
  });

  router.openapi(silentTrucks, async (c) => {
    const data = (await publicService.getSilentTrucks()).map((s) => ({
      ...s,
      last_seen_at: s.last_seen_at?.toISOString() ?? null,
    }));
    c.header('Cache-Control', POSITIONS_CACHE);
    return c.json({ data }, 200);
  });

  router.openapi(arrivals, async (c) => c.json({ data: await publicService.getArrivals(c.req.valid('query')) }, 200));

  return router;
}
