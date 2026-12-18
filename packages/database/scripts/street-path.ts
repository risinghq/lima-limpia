import process from 'node:process';

export type LatLng = { lat: number; lng: number };

const TIMEOUT_MS = 10_000;

/** What `route.path` stores: the OSRM geometry, or the straight line when OSRM cannot be reached. */
export type StreetPath = { type: 'LineString'; coordinates: [number, number][] };

export function straightPath(points: LatLng[]): StreetPath {
  return { type: 'LineString', coordinates: points.map((p) => [p.lng, p.lat]) };
}

/**
 * Snaps the points to the street network through the OSRM server in OSRM_URL (OSRM_HEADERS holds
 * the proxy headers as one-line JSON). Returns null when no server is configured or it fails, so
 * a seed on a laptop without OSRM still runs, with straight lines.
 */
export async function snapToStreets(points: LatLng[], fetcher: typeof fetch = fetch): Promise<StreetPath | null> {
  const baseUrl = process.env.OSRM_URL?.replace(/\/+$/, '');
  if (!baseUrl) {
    return null;
  }
  const headers: Record<string, string> = process.env.OSRM_HEADERS ? JSON.parse(process.env.OSRM_HEADERS) : {};
  const coordinates = points.map((p) => `${p.lng},${p.lat}`).join(';');
  try {
    const response = await fetcher(`${baseUrl}/route/v1/driving/${coordinates}?overview=full&geometries=geojson`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as { code: string; routes?: { geometry: StreetPath }[] };
    return body.code === 'Ok' ? (body.routes?.[0]?.geometry ?? null) : null;
  } catch {
    return null;
  }
}
