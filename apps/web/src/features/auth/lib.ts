'use server';

import type { AuthUser, Session } from '@lima-garbage/api-types';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { hasAnyRole, PROTECTED_ROLES, type Role, toRoleList } from '@/features/auth/roles';
import { api } from '@/lib/api';

export interface AuthContext {
  user: AuthUser;
  session: Session;
  /** The user's organization membership role(s), the source of truth for staff access. Empty for a citizen. */
  roles: string[];
}

/** A failed role lookup must fail the request, not masquerade as an unauthenticated user. */
export const getAuth = cache(async (): Promise<AuthContext | null> => {
  // Both calls read the same cookie, so they run together. A role lookup that fails
  // must still fail the request, so it is awaited outside the session's catch.
  const memberRolePromise = api.auth.getActiveMemberRole();
  memberRolePromise.catch(() => {});

  let session: Awaited<ReturnType<typeof api.auth.getSession>>;

  try {
    session = await api.auth.getSession();
  } catch {
    return null;
  }

  if (!session?.session) {
    return null;
  }

  const memberRole = await memberRolePromise;

  return { user: session.user, session: session.session, roles: toRoleList(memberRole?.role) };
});

export const getCurrentUser = cache(async (): Promise<AuthUser | null> => (await getAuth())?.user ?? null);

export const getUserRoles = cache(async (): Promise<string[]> => (await getAuth())?.roles ?? []);

export const requireUser = cache(async (): Promise<AuthUser> => {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/signin');
  }

  return user;
});

/** Require a signed-in user with one of `allowedRoles`. Throws for use in server actions. */
export async function requireRole(allowedRoles: Role[]): Promise<AuthUser> {
  const user = await requireUser();
  const userRoles = await getUserRoles();

  if (!hasAnyRole(userRoles, allowedRoles)) {
    throw new Error('Unauthorized');
  }

  return user;
}

/** Require a signed-in user with one of the dashboard-wide protected roles. */
export async function requireProtectedRole(): Promise<AuthUser> {
  return await requireRole(PROTECTED_ROLES);
}
