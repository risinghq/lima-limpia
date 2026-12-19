import 'server-only';
import type { PublicDistrict, PublicPosition, PublicRouteDetail, SilentTruck } from '@lima-garbage/api-types';

import { ENV } from '@/lib/env';

// Routes change when a municipality edits them, so five minutes of staleness is fine.
const ROUTES_REVALIDATE_SECONDS = 300;

/** Every published route with its path and stops, or null when the API cannot answer. The page renders without them. */
export async function getPublicRoutes(): Promise<PublicRouteDetail[] | null> {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/api/public/network`, {
      next: { revalidate: ROUTES_REVALIDATE_SECONDS },
    });
    if (!response.ok) {
      return null;
    }
    const body: { data: PublicRouteDetail[] } = await response.json();
    return body.data;
  } catch {
    return null;
  }
}

/** Every district limit, or null when the API cannot answer. The map draws without them. */
export async function getDistricts(): Promise<PublicDistrict[] | null> {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/api/public/districts`, {
      next: { revalidate: ROUTES_REVALIDATE_SECONDS },
    });
    if (!response.ok) {
      return null;
    }
    const body: { data: PublicDistrict[] } = await response.json();
    return body.data;
  } catch {
    return null;
  }
}

/** Live truck positions, or null when the API cannot answer. Never cached: a delay is read while it happens. */
export async function getLivePositions(): Promise<PublicPosition[] | null> {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/api/public/positions`, { cache: 'no-store' });
    if (!response.ok) {
      return null;
    }
    const body: { data: PublicPosition[] } = await response.json();
    return body.data;
  } catch {
    return null;
  }
}

/** Runs that stopped sending fixes, or null when the API cannot answer. */
export async function getSilentTrucks(): Promise<SilentTruck[] | null> {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/api/public/silent-trucks`, { cache: 'no-store' });
    if (!response.ok) {
      return null;
    }
    const body: { data: SilentTruck[] } = await response.json();
    return body.data;
  } catch {
    return null;
  }
}

/** One active route with its path, or null when it is not published or the API cannot answer. */
export async function getPublicRoute(id: string): Promise<PublicRouteDetail | null> {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/api/public/routes/${encodeURIComponent(id)}`, {
      next: { revalidate: ROUTES_REVALIDATE_SECONDS },
    });
    if (!response.ok) {
      return null;
    }
    const body: { data: PublicRouteDetail } = await response.json();
    return body.data;
  } catch {
    return null;
  }
}
