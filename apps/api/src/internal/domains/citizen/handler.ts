import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';

import { createOpenApiRouter, jsonBody, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';

import type { AuthEnv } from '../auth/types';
import { CitizenIssueReportSchema, CreateCitizenIssueSchema } from '../issues/schemas';
import { UpdateLocationSchema } from '../locations/schemas';
import type { CitizenService } from './service';

const OkSchema = z.object({ success: z.literal(true) });
const MessageSchema = z.object({ message: z.string() });

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller is not a citizen'),
};

const updateLocation = createRoute({
  method: 'put',
  path: '/profile/location',
  operationId: 'updateCitizenLocation',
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
  operationId: 'reportCitizenIssue',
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
  operationId: 'listCitizenIssues',
  tags: ['citizen'],
  summary: "The citizen's own reports",
  responses: {
    200: jsonData(z.array(CitizenIssueReportSchema), 'The reports, newest first'),
    ...denied,
  },
});

// Clients shrink a photo to about 1280 px before upload, which lands near 200 KB.
const MAX_PHOTO_BYTES = 1024 * 1024;

const PhotoSchema = z.object({ id: z.uuid(), url: z.url() }).openapi('Photo');

const uploadPhoto = createRoute({
  method: 'post',
  path: '/photos',
  operationId: 'uploadCitizenPhoto',
  tags: ['citizen'],
  summary: 'Upload a JPEG photo for a report',
  request: {
    body: {
      content: { 'image/jpeg': { schema: z.string().openapi({ type: 'string', format: 'binary' }) } },
      required: true,
    },
  },
  responses: {
    201: jsonData(PhotoSchema, 'The photo is stored; send its url as photo_url'),
    400: jsonError('The body is not a JPEG image'),
    413: jsonError('The photo is larger than 1 MB'),
    ...denied,
  },
});

const PushTokenSchema = z.object({
  token: z.string().min(1).max(4096),
  device_type: z.enum(['ios', 'android']),
});

const registerPushToken = createRoute({
  method: 'put',
  path: '/push-token',
  operationId: 'registerCitizenPushToken',
  tags: ['citizen'],
  summary: "Register this device's push token",
  request: { body: jsonBody(PushTokenSchema) },
  responses: {
    200: jsonData(OkSchema, 'The token is stored'),
    400: validationFailed,
    ...denied,
  },
});

const removePushToken = createRoute({
  method: 'delete',
  path: '/push-token/{token}',
  operationId: 'removeCitizenPushToken',
  tags: ['citizen'],
  summary: 'Stop push alerts on this device, as at sign-out',
  request: { params: z.object({ token: z.string().min(1) }) },
  responses: {
    200: jsonData(OkSchema, 'The token is removed'),
    ...denied,
  },
});

export function createCitizenHandler(
  citizenService: CitizenService,
  citizenOnlyMiddleware: MiddlewareHandler<AuthEnv>,
): OpenAPIHono<AuthEnv> {
  const citizen = createOpenApiRouter<AuthEnv>();

  citizen.use('*', citizenOnlyMiddleware);
  citizen.use(
    '/photos',
    bodyLimit({
      maxSize: MAX_PHOTO_BYTES,
      onError: (c) => c.json({ error: 'The photo is larger than 1 MB' }, 413),
    }),
  );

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

  citizen.openapi(uploadPhoto, async (c) => {
    const content = Buffer.from(await c.req.arrayBuffer());
    return c.json({ data: await citizenService.savePhoto(c.get('user').id, content) }, 201);
  });

  citizen.openapi(registerPushToken, async (c) => {
    const { token, device_type } = c.req.valid('json');
    await citizenService.registerPushToken(c.get('user').id, token, device_type);
    return c.json({ data: { success: true as const } }, 200);
  });

  citizen.openapi(removePushToken, async (c) => {
    await citizenService.removePushToken(c.get('user').id, c.req.valid('param').token);
    return c.json({ data: { success: true as const } }, 200);
  });

  return citizen;
}
