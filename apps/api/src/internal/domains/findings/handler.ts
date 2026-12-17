import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { PermissionRequest } from '@lima-garbage/database';
import type { MiddlewareHandler } from 'hono';

import { createOpenApiRouter, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';
import { CommonSchemas } from '@/internal/shared/utils/validation';

import type { StaffEnv } from '../auth/types';
import { RouteRunsSchema, ScorecardQuerySchema, ScorecardSchema } from './schemas';
import type { ScorecardService } from './service';

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller lacks this permission'),
};

const scorecard = createRoute({
  method: 'get',
  path: '/',
  tags: ['admin'],
  summary: "How well the municipality's routes were served over a window of days",
  request: { query: ScorecardQuerySchema },
  responses: {
    200: jsonData(ScorecardSchema, 'The scorecard'),
    ...denied,
    400: validationFailed,
  },
});

const routeRuns = createRoute({
  method: 'get',
  path: '/routes/{id}',
  tags: ['admin'],
  summary: 'One route with the sections each completed run missed',
  request: { params: z.object({ id: CommonSchemas.id }), query: ScorecardQuerySchema },
  responses: {
    200: jsonData(RouteRunsSchema, 'The route and its runs'),
    ...denied,
    400: validationFailed,
    404: jsonError('No route has this id'),
  },
});

export function createScorecardHandler(
  scorecardService: ScorecardService,
  requirePermission: (permission: PermissionRequest) => MiddlewareHandler<StaffEnv>,
): OpenAPIHono<StaffEnv> {
  const router = createOpenApiRouter<StaffEnv>();
  const canRead = requirePermission({ scorecard: ['read'] });

  router.openapi({ ...scorecard, middleware: canRead }, async (c) => {
    const data = await scorecardService.getScorecard(c.get('scope'), c.req.valid('query'));
    return c.json({ data }, 200);
  });

  router.openapi({ ...routeRuns, middleware: canRead }, async (c) => {
    const { id } = c.req.valid('param');
    const data = await scorecardService.getRouteRuns(c.get('scope'), id, c.req.valid('query'));
    return c.json({ data }, 200);
  });

  return router;
}
