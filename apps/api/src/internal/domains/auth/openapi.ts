import { type OpenAPIHono, z } from '@hono/zod-openapi';

import { jsonBody } from '@/internal/shared/utils/openapi';

const AuthErrorSchema = z.object({ code: z.string(), message: z.string() }).openapi('AuthError');

const AuthUserSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    role: z.string().nullish(),
  })
  .openapi('AuthUser');

const OrganizationSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
  })
  .openapi('Organization');

const SessionSchema = z
  .object({
    id: z.string(),
    userId: z.string(),
    token: z.string(),
    expiresAt: z.iso.datetime(),
    activeOrganizationId: z.string().nullish(),
  })
  .openapi('Session');

const MemberRoleSchema = z.object({ role: z.union([z.string(), z.array(z.string())]) }).openapi('MemberRole');

const authToken = {
  'set-auth-token': {
    description: 'The signed session token. Send it back as `Authorization: Bearer <token>`.',
    schema: { type: 'string' as const },
  },
};

function json<T extends z.ZodType>(schema: T, description: string) {
  return { content: { 'application/json': { schema } }, description };
}

const authError = json(AuthErrorSchema, 'Better Auth refused the request');

/**
 * Better Auth serves these paths itself (see handler.ts), so they are registered by hand. Only
 * the calls a native app makes are listed, with the fields it reads.
 */
export function registerAuthDocs(app: OpenAPIHono): void {
  app.openAPIRegistry.registerComponent('securitySchemes', 'bearer', { type: 'http', scheme: 'bearer' });

  app.openAPIRegistry.registerPath({
    method: 'post',
    path: '/api/auth/sign-in/email',
    operationId: 'signInEmail',
    security: [],
    request: { body: jsonBody(z.object({ email: z.string(), password: z.string() })) },
    responses: {
      200: { ...json(z.object({ user: AuthUserSchema }), 'Signed in'), headers: authToken },
      401: authError,
    },
  });

  app.openAPIRegistry.registerPath({
    method: 'post',
    path: '/api/auth/sign-up/email',
    operationId: 'signUpEmail',
    security: [],
    request: { body: jsonBody(z.object({ name: z.string(), email: z.string(), password: z.string() })) },
    responses: {
      200: { ...json(z.object({ user: AuthUserSchema }), 'Signed up as a citizen'), headers: authToken },
      422: authError,
    },
  });

  app.openAPIRegistry.registerPath({
    method: 'post',
    path: '/api/auth/sign-out',
    operationId: 'signOut',
    responses: { 200: json(z.object({ success: z.boolean() }), 'Signed out') },
  });

  app.openAPIRegistry.registerPath({
    method: 'get',
    path: '/api/auth/get-session',
    operationId: 'getSession',
    responses: {
      200: json(
        z.object({ user: AuthUserSchema, session: SessionSchema }).nullable(),
        'The current session, or null when there is none',
      ),
    },
  });

  app.openAPIRegistry.registerPath({
    method: 'get',
    path: '/api/auth/organization/get-active-member-role',
    operationId: 'getActiveMemberRole',
    responses: {
      200: json(MemberRoleSchema, "The user's role in the active municipality"),
      400: authError,
      401: authError,
    },
  });

  app.openAPIRegistry.registerPath({
    method: 'get',
    path: '/api/auth/organization/list',
    operationId: 'listOrganizations',
    responses: {
      200: json(z.array(OrganizationSchema), 'The municipalities the user belongs to'),
      401: authError,
    },
  });

  app.openAPIRegistry.registerPath({
    method: 'post',
    path: '/api/auth/organization/set-active',
    operationId: 'setActiveOrganization',
    request: { body: jsonBody(z.object({ organizationId: z.string() })) },
    responses: {
      200: { ...json(OrganizationSchema, 'The municipality is now active'), headers: authToken },
      403: authError,
    },
  });
}
