import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { PermissionRequest } from '@lima-garbage/database';
import type { MiddlewareHandler } from 'hono';

import { createOpenApiRouter, jsonBody, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';
import { CommonSchemas } from '@/internal/shared/utils/validation';

import type { StaffEnv } from '../auth/types';
import { CreateProposalSchema, ProposalDetailSchema, ProposalQuerySchema, ProposalSummarySchema } from './schemas';
import type { RouteProposalService } from './service';

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller lacks this permission'),
};

const params = z.object({ id: CommonSchemas.id });

const create = createRoute({
  method: 'post',
  path: '/',
  tags: ['admin'],
  summary: "Propose a faster order for a route's stops, measured on the road network",
  request: { body: jsonBody(CreateProposalSchema) },
  responses: {
    201: jsonData(ProposalDetailSchema, 'The proposal, pending a decision'),
    ...denied,
    400: validationFailed,
    404: jsonError('No route has this id'),
    409: jsonError('The current order is already the fastest'),
    502: jsonError('The routing engine failed'),
    503: jsonError('No routing engine is configured'),
  },
});

const list = createRoute({
  method: 'get',
  path: '/',
  tags: ['admin'],
  summary: 'The newest route proposals',
  request: { query: ProposalQuerySchema },
  responses: {
    200: jsonData(z.array(ProposalSummarySchema), 'Up to 100 proposals, newest first'),
    ...denied,
    400: validationFailed,
  },
});

const get = createRoute({
  method: 'get',
  path: '/{id}',
  tags: ['admin'],
  summary: 'One proposal with both paths and every stop',
  request: { params },
  responses: {
    200: jsonData(ProposalDetailSchema, 'The proposal'),
    ...denied,
    400: validationFailed,
    404: jsonError('No proposal has this id'),
  },
});

const approve = createRoute({
  method: 'post',
  path: '/{id}/approve',
  tags: ['admin'],
  summary: "Apply the proposed order to the route's stops and reject the other pending proposals",
  request: { params },
  responses: {
    200: jsonData(ProposalDetailSchema, 'The approved proposal'),
    ...denied,
    400: validationFailed,
    404: jsonError('No proposal has this id'),
    409: jsonError('The proposal was decided, a truck is on the route, or the stops changed'),
  },
});

const reject = createRoute({
  method: 'post',
  path: '/{id}/reject',
  tags: ['admin'],
  summary: 'Reject a pending proposal',
  request: { params },
  responses: {
    200: jsonData(ProposalDetailSchema, 'The rejected proposal'),
    ...denied,
    400: validationFailed,
    404: jsonError('No proposal has this id'),
    409: jsonError('The proposal was already decided'),
  },
});

export function createRouteProposalHandler(
  proposalService: RouteProposalService,
  requirePermission: (permission: PermissionRequest) => MiddlewareHandler<StaffEnv>,
): OpenAPIHono<StaffEnv> {
  const router = createOpenApiRouter<StaffEnv>();
  const canRead = requirePermission({ route: ['read'] });
  const canUpdate = requirePermission({ route: ['update'] });

  router.openapi({ ...create, middleware: canUpdate }, async (c) => {
    const { route_id } = c.req.valid('json');
    const data = await proposalService.propose(c.get('scope'), route_id, c.get('user').id);
    return c.json({ data }, 201);
  });

  router.openapi({ ...list, middleware: canRead }, async (c) => {
    const data = await proposalService.list(c.get('scope'), c.req.valid('query'));
    return c.json({ data }, 200);
  });

  router.openapi({ ...get, middleware: canRead }, async (c) => {
    const data = await proposalService.get(c.get('scope'), c.req.valid('param').id);
    return c.json({ data }, 200);
  });

  router.openapi({ ...approve, middleware: canUpdate }, async (c) => {
    const data = await proposalService.approve(c.get('scope'), c.req.valid('param').id, c.get('user').id);
    return c.json({ data }, 200);
  });

  router.openapi({ ...reject, middleware: canUpdate }, async (c) => {
    const data = await proposalService.reject(c.get('scope'), c.req.valid('param').id, c.get('user').id);
    return c.json({ data }, 200);
  });

  return router;
}
