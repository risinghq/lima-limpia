/**
 * A stand-in for the two OSRM services route proposals call. Streets are
 * straight lines at a fixed speed, and /trip visits the nearest unvisited
 * point next, which is enough to tell a zigzag from a sweep.
 */
const SPEED_M_PER_S = 8.33;
const EARTH_RADIUS_M = 6_371_000;

type Point = [lng: number, lat: number];

interface Indexed {
  input: number;
  point: Point;
}

function metres([lng1, lat1]: Point, [lng2, lat2]: Point): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

/** Input indexes in visiting order, starting at the first point. */
function nearestNeighbourOrder([first, ...rest]: Indexed[]): number[] {
  if (!first) {
    return [];
  }
  const order = [first.input];
  let at = first.point;
  let left = rest;
  while (left.length > 0) {
    const here = at;
    const next = left.reduce((best, candidate) =>
      metres(here, candidate.point) < metres(here, best.point) ? candidate : best,
    );
    order.push(next.input);
    at = next.point;
    left = left.filter((candidate) => candidate !== next);
  }
  return order;
}

function trip(points: Point[]): Response {
  const order = nearestNeighbourOrder(points.map((point, input) => ({ input, point })));
  const waypoints = points.map((_, input) => ({ waypoint_index: order.indexOf(input), trips_index: 0 }));
  return Response.json({ code: 'Ok', waypoints, trips: [{}] });
}

function route(points: Point[]): Response {
  const legs = points.slice(1).map((point, index) => {
    const distance = metres(points[index] ?? point, point);
    return { distance, duration: distance / SPEED_M_PER_S };
  });
  return Response.json({
    code: 'Ok',
    routes: [
      {
        distance: legs.reduce((sum, leg) => sum + leg.distance, 0),
        duration: legs.reduce((sum, leg) => sum + leg.duration, 0),
        legs,
        geometry: { type: 'LineString', coordinates: points },
      },
    ],
  });
}

// Like an access proxy in front of a real server, the fake refuses a request
// without this header, so every proposal test also checks OSRM_HEADERS.
const ACCESS_HEADER = 'CF-Access-Client-Id';
const ACCESS_TOKEN = 'test-osrm-client';

export function startFakeOsrm() {
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      if (request.headers.get(ACCESS_HEADER) !== ACCESS_TOKEN) {
        return new Response('Forbidden', { status: 403 });
      }
      const [, service, coordinates] = /^\/(trip|route)\/v1\/driving\/(.+)$/.exec(new URL(request.url).pathname) ?? [];
      if (!service || !coordinates) {
        return Response.json({ code: 'InvalidUrl' }, { status: 400 });
      }
      const points = coordinates.split(';').map((pair) => pair.split(',').map(Number) as Point);
      return service === 'trip' ? trip(points) : route(points);
    },
  });
  return {
    server,
    env: { OSRM_URL: server.url.origin, OSRM_HEADERS: JSON.stringify({ [ACCESS_HEADER]: ACCESS_TOKEN }) },
  };
}
