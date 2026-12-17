import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { AppRole } from '@lima-garbage/database';
import type { MiddlewareHandler } from 'hono';

import { createOpenApiRouter, jsonBody, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';
import { CommonSchemas } from '@/internal/shared/utils/validation';

import { AssignmentWithDetailsSchema } from '../assignments/schemas';
import type { StaffEnv } from '../auth/types';
import { CreateDriverIssueSchema } from '../issues/schemas';
import { DriverLocationBatchSchema } from '../locations/schemas';
import type { DriverService } from './service';

const IdParamSchema = z.object({ id: CommonSchemas.id });
const OkSchema = z.object({ success: z.literal(true) });
const MessageSchema = z.object({ message: z.string() });

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller is not a driver'),
};

const currentRoute = createRoute({
  method: 'get',
  path: '/route/current',
  tags: ['driver'],
  summary: "The driver's active assignment, or the next scheduled one",
  responses: {
    200: jsonData(AssignmentWithDetailsSchema, 'The assignment with its route and waypoints'),
    ...denied,
    404: jsonError('No upcoming or active route'),
  },
});

const startAssignment = createRoute({
  method: 'post',
  path: '/assignments/{id}/start',
  tags: ['driver'],
  summary: 'Start a scheduled assignment',
  request: { params: IdParamSchema },
  responses: {
    200: jsonData(OkSchema, 'The assignment is active'),
    400: validationFailed,
    ...denied,
    404: jsonError('No such assignment for this driver'),
  },
});

const completeAssignment = createRoute({
  method: 'post',
  path: '/assignments/{id}/complete',
  tags: ['driver'],
  summary: 'Complete an active assignment',
  request: { params: IdParamSchema },
  responses: {
    200: jsonData(OkSchema, 'The assignment is completed'),
    400: validationFailed,
    ...denied,
    404: jsonError('No such assignment for this driver'),
  },
});

const updateLocation = createRoute({
  method: 'post',
  path: '/location',
  tags: ['driver'],
  summary: "Record the truck's positions for the active assignment",
  description:
    'Takes up to 100 fixes, each with the time the device took it. The current position moves only to a newer fix.',
  request: { body: jsonBody(DriverLocationBatchSchema) },
  responses: {
    200: jsonData(OkSchema, 'The positions are stored'),
    400: validationFailed,
    ...denied,
  },
});

const reportIssue = createRoute({
  method: 'post',
  path: '/issues',
  tags: ['driver'],
  summary: 'Report a problem on the active assignment',
  request: { body: jsonBody(CreateDriverIssueSchema) },
  responses: {
    201: jsonData(MessageSchema, 'The issue is stored'),
    400: validationFailed,
    ...denied,
  },
});

export function createDriverHandler(
  driverService: DriverService,
  authMiddleware: (allowedRoles: AppRole[]) => MiddlewareHandler<StaffEnv>,
): OpenAPIHono<StaffEnv> {
  const driver = createOpenApiRouter<StaffEnv>();

  driver.use('*', authMiddleware(['driver']));

  driver.openapi(currentRoute, async (c) => {
    const route = await driverService.getCurrentRoute(c.get('scope'), c.get('user').id);
    return c.json({ data: route }, 200);
  });

  driver.openapi(startAssignment, async (c) => {
    const { id } = c.req.valid('param');
    await driverService.startAssignment(c.get('scope'), id, c.get('user').id);
    return c.json({ data: { success: true as const } }, 200);
  });

  driver.openapi(completeAssignment, async (c) => {
    const { id } = c.req.valid('param');
    await driverService.completeAssignment(c.get('scope'), id, c.get('user').id);
    return c.json({ data: { success: true as const } }, 200);
  });

  driver.openapi(updateLocation, async (c) => {
    await driverService.recordLocations(c.get('scope'), c.get('user').id, c.req.valid('json').points);
    return c.json({ data: { success: true as const } }, 200);
  });

  driver.openapi(reportIssue, async (c) => {
    await driverService.reportIssue(c.get('scope'), c.get('user').id, c.req.valid('json'));
    return c.json({ data: { message: 'Issue reported successfully' } }, 201);
  });

  return driver;
}
