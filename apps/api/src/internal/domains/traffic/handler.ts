import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { PermissionRequest } from '@lima-garbage/database';
import type { MiddlewareHandler } from 'hono';

import { createOpenApiRouter, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';
import { CommonSchemas } from '@/internal/shared/utils/validation';

import type { StaffEnv } from '../auth/types';
import { HourFactorSchema, RouteTrafficSchema } from './schemas';
import type { TrafficService } from './service';

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller lacks this permission'),
};

const profile = createRoute({
  method: 'get',
  path: '/',
  tags: ['admin'],
  summary: 'How much slower than free flow trucks drive in each hour of the week',
  responses: {
    200: jsonData(z.array(HourFactorSchema), '168 hours, Sunday 00:00 first'),
    ...denied,
  },
});

const forRoute = createRoute({
  method: 'get',
  path: '/routes/{id}',
  tags: ['admin'],
  summary: "A route's run time in traffic on each scheduled day, and the best start",
  request: { params: z.object({ id: CommonSchemas.id }) },
  responses: {
    200: jsonData(RouteTrafficSchema, 'One entry for each day the route is scheduled'),
    ...denied,
    400: validationFailed,
    404: jsonError('No route has this id, or it has no schedule'),
  },
});

export function createTrafficHandler(
  trafficService: TrafficService,
  requirePermission: (permission: PermissionRequest) => MiddlewareHandler<StaffEnv>,
): OpenAPIHono<StaffEnv> {
  const router = createOpenApiRouter<StaffEnv>();
  const canRead = requirePermission({ route: ['read'] });

  router.openapi({ ...profile, middleware: canRead }, async (c) => {
    const hours = await trafficService.profile(c.get('scope'));
    const data = hours.map((h) => ({
      day_of_week: Math.floor(h.hourOfWeek / 24),
      hour: h.hourOfWeek % 24,
      factor: Math.round(h.factor * 100) / 100,
      runs: h.runs,
      source: h.runs > 0 ? ('blended' as const) : ('default' as const),
    }));
    return c.json({ data }, 200);
  });

  router.openapi({ ...forRoute, middleware: canRead }, async (c) => {
    const data = await trafficService.routeTraffic(c.get('scope'), c.req.valid('param').id);
    return c.json({ data }, 200);
  });

  return router;
}
