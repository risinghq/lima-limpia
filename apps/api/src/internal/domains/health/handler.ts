import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

import { createOpenApiRouter } from '@/internal/shared/utils/openapi';

const health = createRoute({
  method: 'get',
  path: '/health',
  tags: ['health'],
  summary: 'Liveness check',
  security: [],
  responses: {
    200: {
      content: {
        'application/json': { schema: z.object({ status: z.literal('ok'), timestamp: z.iso.datetime() }) },
      },
      description: 'The API is up',
    },
  },
});

export function createHealthHandler(): OpenAPIHono {
  const router = createOpenApiRouter();

  router.openapi(health, (c) => c.json({ status: 'ok' as const, timestamp: new Date().toISOString() }, 200));

  return router;
}
