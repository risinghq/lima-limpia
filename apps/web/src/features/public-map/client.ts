import type { Arrival, LatLng, PublicPosition, PublicRouteDetail } from '@/lib/api-contract/public';

// Same-origin paths, served by app/api/public/[...path]/route.ts.
async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/public${path}`, { signal });
  if (!response.ok) {
    throw new Error(`GET ${path} failed with ${response.status}`);
  }
  const body: { data: T } = await response.json();
  return body.data;
}

export const publicApi = {
  positions: (signal?: AbortSignal) => get<PublicPosition[]>('/positions', signal),
  route: (id: string, signal?: AbortSignal) => get<PublicRouteDetail>(`/routes/${encodeURIComponent(id)}`, signal),
  arrivals: ({ lat, lng }: LatLng, signal?: AbortSignal) => get<Arrival[]>(`/arrivals?lat=${lat}&lng=${lng}`, signal),
};
