import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { PermissionRequest } from '@lima-garbage/database';
import type { MiddlewareHandler } from 'hono';

import { createOpenApiRouter, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';

import type { StaffEnv } from '../auth/types';
import { ScorecardQuerySchema } from '../findings/schemas';
import { TruckWithDetailsSchema } from '../trucks/schemas';
import { CoveragePlanSchema, CoverageQuerySchema, DistrictSchema, MetropolitanScorecardSchema } from './schemas';
import type { MetropolitanService } from './service';

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller lacks this permission'),
};

const noDistricts = jsonError('This municipality oversees no districts');

const districts = createRoute({
  method: 'get',
  path: '/',
  tags: ['admin'],
  summary: 'The districts this municipality oversees, empty when it oversees none',
  responses: {
    200: jsonData(z.array(DistrictSchema), 'The districts'),
    ...denied,
  },
});

const scorecard = createRoute({
  method: 'get',
  path: '/scorecard',
  tags: ['admin'],
  summary: 'How well each overseen district served its routes over a window of days',
  request: { query: ScorecardQuerySchema },
  responses: {
    200: jsonData(MetropolitanScorecardSchema, 'The scorecard by district'),
    ...denied,
    400: validationFailed,
    404: noDistricts,
  },
});

const trucks = createRoute({
  method: 'get',
  path: '/trucks',
  tags: ['admin'],
  summary: 'Active trucks across every overseen district, with their last position',
  responses: {
    200: jsonData(z.array(TruckWithDetailsSchema), 'The trucks'),
    ...denied,
    404: noDistricts,
  },
});

const coverage = createRoute({
  method: 'get',
  path: '/coverage',
  tags: ['admin'],
  summary: 'How many trucks each overseen district needs for every street to be passed on a schedule',
  request: { query: CoverageQuerySchema },
  responses: {
    200: jsonData(CoveragePlanSchema, 'The coverage plan by district and for the city'),
    ...denied,
    400: validationFailed,
    404: noDistricts,
  },
});

export function createMetropolitanHandler(
  metropolitanService: MetropolitanService,
  requirePermission: (permission: PermissionRequest) => MiddlewareHandler<StaffEnv>,
): OpenAPIHono<StaffEnv> {
  const router = createOpenApiRouter<StaffEnv>();
  const canRead = requirePermission({ scorecard: ['read'] });

  router.openapi({ ...districts, middleware: canRead }, async (c) => {
    const data = await metropolitanService.getDistricts(c.get('scope'));
    return c.json({ data }, 200);
  });

  router.openapi({ ...scorecard, middleware: canRead }, async (c) => {
    const data = await metropolitanService.getScorecard(c.get('scope'), c.req.valid('query'));
    return c.json({ data }, 200);
  });

  router.openapi({ ...trucks, middleware: canRead }, async (c) => {
    const data = await metropolitanService.getTrucks(c.get('scope'));
    return c.json({ data }, 200);
  });

  router.openapi({ ...coverage, middleware: canRead }, async (c) => {
    const data = await metropolitanService.getCoverage(c.get('scope'), c.req.valid('query'));
    return c.json({ data }, 200);
  });

  return router;
}
