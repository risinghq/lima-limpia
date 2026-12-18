import 'server-only';
import type { PublicRouteDetail } from '@lima-garbage/api-types';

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
