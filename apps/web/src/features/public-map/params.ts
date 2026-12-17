import type { LatLng } from '@/lib/api-contract/public';

/** What a shared map link opens: one route, one pickup point, or both. */
export interface MapView {
  routeId: string | null;
  point: LatLng | null;
}

type SearchParams = Record<string, string | string[] | undefined>;

const COORDINATE_DECIMALS = 5;

function single(value: string | string[] | undefined): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function coordinate(value: string | null, limit: number): number | null {
  if (value === null) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
}

/** Reads `?ruta=ID&lat=..&lng=..`. A malformed point is dropped, not an error. */
export function parseMapView(params: SearchParams): MapView {
  const lat = coordinate(single(params.lat), 90);
  const lng = coordinate(single(params.lng), 180);
  return {
    routeId: single(params.ruta),
    point: lat !== null && lng !== null ? { lat, lng } : null,
  };
}

/** The query string for a view. Five decimals is about one metre, enough for a doorstep. */
export function mapViewQuery(view: MapView): string {
  const params = new URLSearchParams();
  if (view.routeId) {
    params.set('ruta', view.routeId);
  }
  if (view.point) {
    params.set('lat', view.point.lat.toFixed(COORDINATE_DECIMALS));
    params.set('lng', view.point.lng.toFixed(COORDINATE_DECIMALS));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}
