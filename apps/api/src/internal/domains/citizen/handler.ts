import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { MiddlewareHandler } from 'hono';
import { createOpenApiRouter, jsonBody, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';
import type { AuthEnv } from '../auth/types';
import { CitizenIssueReportSchema, CreateCitizenIssueSchema } from '../issues/schemas';
import { UpdateLocationSchema } from '../locations/schemas';
import { CitizenTruckSchema } from '../trucks/schemas';
import { CitizenTruckStatusSchema } from './schemas';
import type { CitizenService } from './service';

const OkSchema = z.object({ success: z.literal(true) });
const MessageSchema = z.object({ message: z.string() });

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller is not a citizen'),
};

const truckStatus = createRoute({
  method: 'get',
  path: '/truck/status',
  tags: ['citizen'],
  summary: "The nearest truck's status for the citizen's saved location",
  responses: {
    200: jsonData(CitizenTruckStatusSchema, 'The status, with an ETA when a truck is on the way'),
    ...denied,
  },
});

const trucks = createRoute({
  method: 'get',
  path: '/trucks',
  tags: ['citizen'],
  summary: 'Every active truck with its last known position',
  responses: {
    200: jsonData(z.array(CitizenTruckSchema), 'The trucks'),
    ...denied,
  },
});

const updateLocation = createRoute({
  method: 'put',
  path: '/profile/location',
  tags: ['citizen'],
  summary: "Save the citizen's home location",
  request: { body: jsonBody(UpdateLocationSchema) },
  responses: {
    200: jsonData(OkSchema, 'The location is saved'),
    400: validationFailed,
    ...denied,
  },
});

const reportIssue = createRoute({
  method: 'post',
  path: '/issues',
  tags: ['citizen'],
  summary: 'Report a problem at a point',
  request: { body: jsonBody(CreateCitizenIssueSchema) },
  responses: {
    201: jsonData(MessageSchema, 'The issue is stored'),
    400: validationFailed,
    ...denied,
  },
});

const listIssues = createRoute({
  method: 'get',
  path: '/issues',
  tags: ['citizen'],
  summary: "The citizen's own reports",
  responses: {
    200: jsonData(z.array(CitizenIssueReportSchema), 'The reports, newest first'),
    ...denied,
  },
});

export function createCitizenHandler(
  citizenService: CitizenService,
  citizenOnlyMiddleware: MiddlewareHandler<AuthEnv>,
): OpenAPIHono<AuthEnv> {
  const citizen = createOpenApiRouter<AuthEnv>();

  citizen.use('*', citizenOnlyMiddleware);

  citizen.openapi(truckStatus, async (c) => {
    const status = await citizenService.getTruckStatus(c.get('user').id);
    return c.json({ data: status }, 200);
  });

  citizen.openapi(trucks, async (c) => c.json({ data: await citizenService.getTrucks() }, 200));

  citizen.openapi(updateLocation, async (c) => {
    const { lat, lng } = c.req.valid('json');
    await citizenService.updateLocation(c.get('user').id, lat, lng);
    return c.json({ data: { success: true as const } }, 200);
  });

  citizen.openapi(reportIssue, async (c) => {
    await citizenService.reportIssue(c.get('user').id, c.req.valid('json'));
    return c.json({ data: { message: 'Issue reported successfully' } }, 201);
  });

  citizen.openapi(listIssues, async (c) => c.json({ data: await citizenService.getUserIssues(c.get('user').id) }, 200));

  return citizen;
}
