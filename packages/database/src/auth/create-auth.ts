import { betterAuth, type DBTransactionAdapter, getCurrentAdapter } from 'better-auth';
import { admin, bearer, organization } from 'better-auth/plugins';
import type { Pool } from 'pg';

import {
  appAc,
  appPluginRoles,
  IMPERSONATION_SESSION_SECONDS,
  PlatformRoles,
  platformAdminPluginRoles,
} from './roles.ts';

export interface CreateAppAuthOptions {
  pool: Pool;
  secret: string;
  baseURL: string;
  trustedOrigins?: string[];
  sendResetPassword?: (data: { user: { email: string; name: string }; url: string }) => Promise<void>;
}

/**
 * The one Better Auth configuration every user-creating entry point uses: the API server, the
 * seed script, and the operator's setup scripts. `admin`'s `roles` is `platformAdminPluginRoles`
 * everywhere: only the support role holds a grant there, and only the API's support routes call
 * the plugin with a caller's session (see ARCHITECTURE.md).
 */
export function createAppAuth(options: CreateAppAuthOptions) {
  return betterAuth({
    database: options.pool,
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    emailAndPassword: {
      enabled: true,
      ...(options.sendResetPassword ? { sendResetPassword: options.sendResetPassword } : {}),
    },
    telemetry: { enabled: false },
    databaseHooks: {
      session: {
        create: {
          // A new session opens in the user's first municipality, so a client signs in with one
          // request instead of listing organizations and setting one active. Support sets the
          // municipality of an impersonated session itself.
          before: async (session, ctx) => {
            if (session.activeOrganizationId || session.impersonatedBy || !ctx) {
              return;
            }
            // Sign-up creates the session inside a transaction, so the lookup must use that
            // transaction's adapter; a second pool connection would wait on it.
            const adapter = await getCurrentAdapter(ctx.context.adapter);
            const organizationId = await firstOrganizationId(adapter, session.userId);
            return organizationId ? { data: { ...session, activeOrganizationId: organizationId } } : undefined;
          },
        },
      },
    },
    plugins: [
      organization({
        ac: appAc,
        roles: appPluginRoles,
        allowUserToCreateOrganization: false,
      }),
      admin({
        ac: appAc,
        roles: platformAdminPluginRoles,
        adminRoles: [PlatformRoles.SUPPORT],
        defaultRole: 'citizen',
        impersonationSessionDuration: IMPERSONATION_SESSION_SECONDS,
      }),
      // The Android apps send the signed `set-auth-token` value as a bearer token. The bare
      // session id from the database is refused, so a leaked row cannot be replayed.
      bearer({ requireSignature: true }),
    ],
  });
}

async function firstOrganizationId(adapter: DBTransactionAdapter, userId: string): Promise<string | null> {
  const [member] = await adapter.findMany<{ organizationId: string }>({
    model: 'member',
    where: [{ field: 'userId', value: userId }],
    sortBy: { field: 'createdAt', direction: 'asc' },
    limit: 1,
  });
  return member?.organizationId ?? null;
}

export type AppAuth = ReturnType<typeof createAppAuth>;
