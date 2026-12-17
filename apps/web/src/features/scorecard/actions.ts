'use server';

import type { RouteRuns, Scorecard } from '@lima-garbage/api-types';
import { notFound } from 'next/navigation';

import { requireProtectedRole } from '@/features/auth/lib';
import { ApiError, api, type DayWindow } from '@/lib/api';

const HTTP_NOT_FOUND = 404;

export async function getScorecard(window: DayWindow): Promise<Scorecard> {
  await requireProtectedRole();
  return await api.admin.getScorecard(window);
}

export async function getRouteRuns(routeId: string, window: DayWindow): Promise<RouteRuns> {
  await requireProtectedRole();
  try {
    return await api.admin.getRouteRuns(routeId, window);
  } catch (error) {
    if (error instanceof ApiError && error.status === HTTP_NOT_FOUND) {
      notFound();
    }
    throw error;
  }
}
