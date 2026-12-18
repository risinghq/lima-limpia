import type { RoutingConfig } from '@/internal/shared/config/config';
import { UnavailableError, UpstreamError, ValidationError } from '@/internal/shared/utils/errors';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface DrivenRoute {
  distanceM: number;
  durationS: number;
  /** Seconds from each point to the next, one fewer than the points. */
  legDurationsS: number[];
  /** GeoJSON LineString along the streets, in lng/lat order. */
  geometry: { type: 'LineString'; coordinates: [number, number][] };
}

// The public OSRM build caps /trip and /route at 100 coordinates by default.
const MAX_POINTS = 100;
const TIMEOUT_MS = 10_000;

interface OsrmResponse {
  code: string;
  message?: string;
}

interface TripResponse extends OsrmResponse {
  waypoints: { waypoint_index: number; trips_index: number }[];
}

interface RouteResponse extends OsrmResponse {
  routes: {
    distance: number;
    duration: number;
    legs: { duration: number }[];
    geometry: DrivenRoute['geometry'];
  }[];
}

/** Street routing over an OSRM server's HTTP API, driving profile. */
export class OsrmClient {
  private readonly baseUrl: string | undefined;
  private readonly headers: Record<string, string>;

  constructor(
    config: RoutingConfig,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    this.baseUrl = config.osrmUrl?.replace(/\/+$/, '');
    this.headers = config.osrmHeaders;
  }

  /**
   * The fastest visiting order that starts at the first point and returns to
   * it, as indexes into `points`. OSRM solves an open trip only when both ends
   * are fixed, and a route has no fixed last stop, so the caller measures the
   * open legs itself.
   */
  async tripOrder(points: LatLng[]): Promise<number[]> {
    const body = await this.call<TripResponse>('trip', points, 'source=first&roundtrip=true');
    return orderOf(body);
  }

  /**
   * The fastest visiting order that starts at the first point and ends at the
   * last, as indexes into `points`.
   */
  async tripOrderToEnd(points: LatLng[]): Promise<number[]> {
    const body = await this.call<TripResponse>('trip', points, 'source=first&destination=last&roundtrip=false');
    return orderOf(body);
  }

  /** The driven route through `points` in the given order. */
  async route(points: LatLng[]): Promise<DrivenRoute> {
    const body = await this.call<RouteResponse>('route', points, 'overview=full&geometries=geojson');
    const [best] = body.routes;
    if (!best) {
      throw new UpstreamError('The routing service returned no route');
    }
    return {
      distanceM: best.distance,
      durationS: best.duration,
      legDurationsS: best.legs.map((leg) => leg.duration),
      geometry: best.geometry,
    };
  }

  private async call<T extends OsrmResponse>(service: string, points: LatLng[], query: string): Promise<T> {
    if (!this.baseUrl) {
      throw new UnavailableError('Route proposals need OSRM_URL');
    }
    if (points.length > MAX_POINTS) {
      throw new ValidationError(`A route can have at most ${MAX_POINTS} stops for a proposal`);
    }

    const coordinates = points.map((point) => `${point.lng},${point.lat}`).join(';');
    const url = `${this.baseUrl}/${service}/v1/driving/${coordinates}?${query}`;

    let response: Response;
    try {
      response = await this.fetcher(url, { headers: this.headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (error) {
      throw new UpstreamError('The routing service did not answer', { cause: error });
    }

    const body = (await response.json().catch(() => null)) as T | null;
    if (!body || body.code !== 'Ok') {
      const reason = body?.message ?? body?.code ?? `HTTP ${response.status}`;
      throw new UpstreamError(`The routing service refused the request: ${reason}`);
    }
    return body;
  }
}

function orderOf(body: TripResponse): number[] {
  return body.waypoints
    .map((waypoint, input) => ({ input, position: waypoint.waypoint_index }))
    .toSorted((a, b) => a.position - b.position)
    .map((entry) => entry.input);
}
