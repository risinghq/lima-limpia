import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { PermissionRequest } from '@lima-garbage/database';
import type { MiddlewareHandler } from 'hono';

import { createOpenApiRouter, jsonBody, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';

import type { StaffEnv } from '../auth/types';
import { PreviewRequestSchema, PreviewSchema, UncoveredAreaSchema, UncoveredQuerySchema } from './schemas';
import type { RoutePlanningService } from './service';

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller lacks this permission'),
};

const preview = createRoute({
  method: 'post',
  path: '/preview',
  tags: ['admin'],
  summary: 'Measure a drawn route on the streets: distance, time, residents reached and drop-off points',
  request: { body: jsonBody(PreviewRequestSchema) },
  responses: {
    200: jsonData(PreviewSchema, 'The measured route'),
    ...denied,
    400: validationFailed,
    502: jsonError('The routing engine failed'),
    503: jsonError('No routing engine is configured'),
  },
});

const uncovered = createRoute({
  method: 'get',
  path: '/uncovered',
  tags: ['admin'],
  summary: 'The areas with the most residents that no active route passes',
  request: { query: UncoveredQuerySchema },
  responses: {
    200: jsonData(z.array(UncoveredAreaSchema), 'Areas, most residents first'),
    ...denied,
    400: validationFailed,
  },
});

export function createRoutePlanningHandler(
  service: RoutePlanningService,
  requirePermission: (permission: PermissionRequest) => MiddlewareHandler<StaffEnv>,
): OpenAPIHono<StaffEnv> {
  const router = createOpenApiRouter<StaffEnv>();
  const canRead = requirePermission({ route: ['read'] });

  router.openapi({ ...preview, middleware: canRead }, async (c) => {
    const data = await service.preview(c.get('scope'), c.req.valid('json'));
    return c.json({ data }, 200);
  });

  router.openapi({ ...uncovered, middleware: canRead }, async (c) => {
    const data = await service.uncovered(c.get('scope'), c.req.valid('query').limit);
    return c.json({ data }, 200);
  });

  return router;
}
