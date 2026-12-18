import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { PermissionRequest } from '@lima-garbage/database';
import type { MiddlewareHandler } from 'hono';

import { createOpenApiRouter, jsonBody, jsonData, jsonError, validationFailed } from '@/internal/shared/utils/openapi';
import { CommonSchemas } from '@/internal/shared/utils/validation';

import { CreateAssignmentSchema, RouteAssignmentSchema } from '../assignments/schemas';
import type { StaffEnv } from '../auth/types';
import { CreateAdminIssueSchema, IssueReportSummarySchema } from '../issues/schemas';
import {
  CreateRouteSchema,
  RouteSchema,
  RouteWaypointSchema,
  RouteWithDetailsSchema,
  SetDepotSchema,
} from '../routes/schemas';
import { CreateTruckSchema, TruckSchema, TruckWithDetailsSchema } from '../trucks/schemas';
import { CreateDriverSchema, CreateUserSchema, UpdateUserSchema, UserWithRoleSchema } from './schemas';
import type { AdminService } from './service';

const IdParamSchema = z.object({ id: CommonSchemas.id });
const MessageSchema = z.object({ message: z.string() });

const denied = {
  401: jsonError('No session'),
  403: jsonError('The caller lacks this permission'),
};

const listDrivers = createRoute({
  method: 'get',
  path: '/drivers',
  tags: ['admin'],
  summary: "The organization's drivers",
  responses: { 200: jsonData(z.array(UserWithRoleSchema), 'The drivers'), ...denied },
});

const listSupervisors = createRoute({
  method: 'get',
  path: '/supervisors',
  tags: ['admin'],
  summary: "The organization's supervisors",
  responses: { 200: jsonData(z.array(UserWithRoleSchema), 'The supervisors'), ...denied },
});

const createDriver = createRoute({
  method: 'post',
  path: '/drivers',
  tags: ['admin'],
  summary: 'Create a driver in the organization',
  request: { body: jsonBody(CreateDriverSchema) },
  responses: {
    201: jsonData(UserWithRoleSchema, 'The new driver'),
    400: validationFailed,
    ...denied,
    409: jsonError('The email is taken'),
  },
});

const createUser = createRoute({
  method: 'post',
  path: '/users',
  tags: ['admin'],
  summary: 'Create a staff user in the organization',
  request: { body: jsonBody(CreateUserSchema) },
  responses: {
    201: jsonData(UserWithRoleSchema, 'The new user'),
    400: validationFailed,
    401: jsonError('No session'),
    403: jsonError('The caller lacks this permission or cannot manage the role'),
    409: jsonError('The email is taken'),
  },
});

const updateUser = createRoute({
  method: 'patch',
  path: '/users/{id}',
  tags: ['admin'],
  summary: "Update a staff user's name, email or password",
  request: { params: IdParamSchema, body: jsonBody(UpdateUserSchema) },
  responses: {
    200: jsonData(UserWithRoleSchema, 'The updated user'),
    400: validationFailed,
    401: jsonError('No session'),
    403: jsonError('The caller lacks this permission or cannot manage the role'),
    404: jsonError('No such user in the organization'),
    409: jsonError('The email is taken'),
  },
});

const listTrucks = createRoute({
  method: 'get',
  path: '/trucks',
  tags: ['admin'],
  summary: 'Trucks with their last position and current assignment',
  responses: { 200: jsonData(z.array(TruckWithDetailsSchema), 'The trucks'), ...denied },
});

const createTruck = createRoute({
  method: 'post',
  path: '/trucks',
  tags: ['admin'],
  summary: 'Register a truck',
  request: { body: jsonBody(CreateTruckSchema) },
  responses: {
    201: jsonData(TruckSchema, 'The new truck'),
    400: validationFailed,
    ...denied,
    409: jsonError('The license plate is taken'),
  },
});

const deactivateTruck = createRoute({
  method: 'delete',
  path: '/trucks/{id}',
  tags: ['admin'],
  summary: 'Deactivate a truck',
  request: { params: IdParamSchema },
  responses: {
    204: { description: 'The truck is inactive' },
    400: validationFailed,
    ...denied,
    404: jsonError('No such truck'),
  },
});

const listRoutes = createRoute({
  method: 'get',
  path: '/routes',
  tags: ['admin'],
  summary: 'Routes with their author and waypoint count',
  responses: { 200: jsonData(z.array(RouteWithDetailsSchema), 'The routes'), ...denied },
});

const createRouteRoute = createRoute({
  method: 'post',
  path: '/routes',
  tags: ['admin'],
  summary: 'Create a route with its waypoints',
  request: { body: jsonBody(CreateRouteSchema) },
  responses: {
    201: jsonData(RouteSchema, 'The new route'),
    400: validationFailed,
    ...denied,
  },
});

const listWaypoints = createRoute({
  method: 'get',
  path: '/routes/{id}/waypoints',
  tags: ['admin'],
  summary: "A route's waypoints in order",
  request: { params: IdParamSchema },
  responses: {
    200: jsonData(z.array(RouteWaypointSchema), 'The waypoints'),
    400: validationFailed,
    ...denied,
    404: jsonError('No such route'),
  },
});

const setRouteDepot = createRoute({
  method: 'patch',
  path: '/routes/{id}/depot',
  tags: ['admin'],
  summary: "Place or clear a route's depot, and redraw its path to end there",
  request: { params: IdParamSchema, body: jsonBody(SetDepotSchema) },
  responses: {
    200: jsonData(RouteSchema, 'The updated route'),
    400: validationFailed,
    ...denied,
    404: jsonError('No such route'),
  },
});

const createAssignment = createRoute({
  method: 'post',
  path: '/assignments',
  tags: ['admin'],
  summary: 'Assign a route, truck and driver to a time window',
  request: { body: jsonBody(CreateAssignmentSchema) },
  responses: {
    201: jsonData(RouteAssignmentSchema, 'The new assignment'),
    400: validationFailed,
    ...denied,
    409: jsonError('The truck or driver is already assigned in that window'),
  },
});

const listIssues = createRoute({
  method: 'get',
  path: '/issues',
  tags: ['admin'],
  summary: 'Open driver and citizen issues',
  responses: { 200: jsonData(z.array(IssueReportSummarySchema), 'The open issues'), ...denied },
});

const createIssue = createRoute({
  method: 'post',
  path: '/issues',
  tags: ['admin'],
  summary: 'Record an issue',
  request: { body: jsonBody(CreateAdminIssueSchema) },
  responses: {
    201: jsonData(MessageSchema, 'The issue is stored'),
    400: validationFailed,
    ...denied,
  },
});

export function createAdminHandler(
  adminService: AdminService,
  requirePermission: (permission: PermissionRequest) => MiddlewareHandler<StaffEnv>,
): OpenAPIHono<StaffEnv> {
  const admin = createOpenApiRouter<StaffEnv>();

  // Route middleware runs before request validation, so a caller without the permission gets 403, not 400.
  admin.openapi({ ...listDrivers, middleware: requirePermission({ user: ['list'] }) }, async (c) => {
    const drivers = await adminService.getUsersByRole(c.get('scope').organizationId, 'driver');
    return c.json({ data: drivers }, 200);
  });

  admin.openapi({ ...listSupervisors, middleware: requirePermission({ user: ['list'] }) }, async (c) => {
    const supervisors = await adminService.getUsersByRole(c.get('scope').organizationId, 'supervisor');
    return c.json({ data: supervisors }, 200);
  });

  admin.openapi({ ...createDriver, middleware: requirePermission({ user: ['create'] }) }, async (c) => {
    const driver = await adminService.createDriver(c.req.valid('json'), c.get('scope').organizationId);
    return c.json({ data: driver }, 201);
  });

  admin.openapi({ ...createUser, middleware: requirePermission({ user: ['create'] }) }, async (c) => {
    const user = await adminService.createUser(c.req.raw.headers, c.req.valid('json'), c.get('scope').organizationId);
    return c.json({ data: user }, 201);
  });

  admin.openapi({ ...updateUser, middleware: requirePermission({ user: ['create'] }) }, async (c) => {
    const { id } = c.req.valid('param');
    const user = await adminService.updateUser(c.req.raw.headers, id, c.req.valid('json'), {
      organizationId: c.get('scope').organizationId,
      impersonatedBy: c.get('impersonatedBy'),
    });
    return c.json({ data: user }, 200);
  });

  admin.openapi({ ...listTrucks, middleware: requirePermission({ truck: ['read'] }) }, async (c) => {
    const trucks = await adminService.getTrucks(c.get('scope'));
    return c.json({ data: trucks }, 200);
  });

  admin.openapi({ ...createTruck, middleware: requirePermission({ truck: ['create'] }) }, async (c) => {
    const truck = await adminService.createTruck(c.get('scope'), c.req.valid('json'));
    return c.json({ data: truck }, 201);
  });

  admin.openapi({ ...deactivateTruck, middleware: requirePermission({ truck: ['delete'] }) }, async (c) => {
    await adminService.deactivateTruck(c.get('scope'), c.req.valid('param').id);
    return c.body(null, 204);
  });

  admin.openapi({ ...listRoutes, middleware: requirePermission({ route: ['read'] }) }, async (c) => {
    const routes = await adminService.getRoutes(c.get('scope'));
    return c.json({ data: routes }, 200);
  });

  admin.openapi({ ...createRouteRoute, middleware: requirePermission({ route: ['create'] }) }, async (c) => {
    const route = await adminService.createRoute(c.get('scope'), c.req.valid('json'), c.get('user').id);
    return c.json({ data: route }, 201);
  });

  admin.openapi({ ...listWaypoints, middleware: requirePermission({ route: ['read'] }) }, async (c) => {
    const waypoints = await adminService.getRouteWaypoints(c.get('scope'), c.req.valid('param').id);
    return c.json({ data: waypoints }, 200);
  });

  admin.openapi({ ...setRouteDepot, middleware: requirePermission({ route: ['update'] }) }, async (c) => {
    const { depot_lat, depot_lng } = c.req.valid('json');
    const depot = depot_lat === null || depot_lng === null ? null : { lat: depot_lat, lng: depot_lng };
    const route = await adminService.setRouteDepot(c.get('scope'), c.req.valid('param').id, depot);
    return c.json({ data: route }, 200);
  });

  admin.openapi({ ...createAssignment, middleware: requirePermission({ assignment: ['create'] }) }, async (c) => {
    const assignment = await adminService.createAssignment(c.get('scope'), c.req.valid('json'), c.get('user').id);
    return c.json({ data: assignment }, 201);
  });

  admin.openapi({ ...listIssues, middleware: requirePermission({ issue: ['read'] }) }, async (c) => {
    const issues = await adminService.getOpenIssues(c.get('scope'));
    return c.json({ data: issues }, 200);
  });

  admin.openapi({ ...createIssue, middleware: requirePermission({ issue: ['create'] }) }, async (c) => {
    await adminService.createIssue(c.get('scope'), c.req.valid('json'), c.get('user').id);
    return c.json({ data: { message: 'Issue created successfully' } }, 201);
  });

  return admin;
}
