import 'server-only';
import type { PublicRoute } from '@/lib/api-contract/public';
import { ENV } from '@/lib/env';

// Routes change when a municipality edits them, so five minutes of staleness is fine.
const ROUTES_REVALIDATE_SECONDS = 300;

/** The published routes, or null when the API cannot answer. The page renders without them. */
export async function getPublicRoutes(): Promise<PublicRoute[] | null> {
  try {
    const response = await fetch(`${ENV.API_BASE_URL}/api/public/routes`, {
      next: { revalidate: ROUTES_REVALIDATE_SECONDS },
    });
    if (!response.ok) {
      return null;
    }
    const body: { data: PublicRoute[] } = await response.json();
    return body.data;
  } catch {
    return null;
  }
}
