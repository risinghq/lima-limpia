'use server';

import type { CoveragePlan, District, MetropolitanScorecard, TruckWithDetails } from '@lima-garbage/api-types';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { getUserRoles, requireProtectedRole } from '@/features/auth/lib';
import { hasAnyRole, PROTECTED_ROLES } from '@/features/auth/roles';
import { ApiError, api, type DayWindow } from '@/lib/api';

const HTTP_NOT_FOUND = 404;

/** The districts the active municipality oversees. Empty for a district or a role that cannot read scorecards. */
export const getDistricts = cache(async (): Promise<District[]> => {
  // The list is fetched while the roles resolve, so a staff render pays one round trip, not two.
  const districts = api.admin.getDistricts();
  districts.catch(() => {});

  if (!hasAnyRole(await getUserRoles(), PROTECTED_ROLES)) {
    return [];
  }
  return await districts;
});

async function orNotFound<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof ApiError && error.status === HTTP_NOT_FOUND) {
      notFound();
    }
    throw error;
  }
}

export async function getMetropolitanScorecard(window: DayWindow): Promise<MetropolitanScorecard> {
  await requireProtectedRole();
  return await orNotFound(() => api.admin.getMetropolitanScorecard(window));
}

export async function getCoveragePlan(visitsPerWeek: number): Promise<CoveragePlan> {
  await requireProtectedRole();
  return await orNotFound(() => api.admin.getCoveragePlan(visitsPerWeek));
}

export async function getMetropolitanTrucks(): Promise<TruckWithDetails[]> {
  await requireProtectedRole();
  return await orNotFound(() => api.admin.getMetropolitanTrucks());
}
