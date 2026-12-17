export interface Stop {
  lat: number;
  lng: number;
}

export interface Fix {
  lat: number;
  lng: number;
  /** Metres per second, the unit the Android client reports. */
  speed: number;
  /** Degrees clockwise from north. */
  heading: number;
  recorded_at: string;
}

export interface TripOptions {
  speedMetresPerSecond: number;
  intervalSeconds: number;
  startAt: Date;
}

const EARTH_RADIUS_METRES = 6_371_000;
const DEGREES_PER_TURN = 360;
const MILLISECONDS_PER_SECOND = 1000;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (value: number) => (value * 180) / Math.PI;

function distanceMetres(from: Stop, to: Stop): number {
  const dLat = radians(to.lat - from.lat);
  const dLng = radians(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METRES * Math.asin(Math.sqrt(a));
}

function bearing(from: Stop, to: Stop): number {
  const dLng = radians(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(radians(to.lat));
  const x =
    Math.cos(radians(from.lat)) * Math.sin(radians(to.lat)) -
    Math.sin(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.cos(dLng);
  return (degrees(Math.atan2(y, x)) + DEGREES_PER_TURN) % DEGREES_PER_TURN;
}

/**
 * The fixes a truck driving through `stops` in order would report: one every `intervalSeconds`
 * at a constant speed, the first at the first stop and the last at the last stop. Points are
 * interpolated linearly in degrees, which is exact enough over the few hundred metres between
 * two waypoints.
 */
export function planTrip(stops: Stop[], options: TripOptions): Fix[] {
  const legs = stops.slice(1).map((to, index) => {
    // oxlint-disable-next-line typescript/no-non-null-assertion -- index is within stops.
    const from = stops[index]!;
    return { from, to, metres: distanceMetres(from, to), heading: bearing(from, to) };
  });
  const [first] = stops;
  if (!first || legs.length === 0) {
    throw new Error('A trip needs at least two stops.');
  }

  const step = options.speedMetresPerSecond * options.intervalSeconds;
  const total = legs.reduce((sum, leg) => sum + leg.metres, 0);
  const fixCount = Math.ceil(total / step) + 1;
  const start = options.startAt.getTime();

  return Array.from({ length: fixCount }, (_, index) => {
    let remaining = Math.min(index * step, total);
    // oxlint-disable-next-line typescript/no-non-null-assertion -- legs is non-empty.
    let leg = legs[0]!;
    for (leg of legs) {
      if (remaining <= leg.metres) {
        break;
      }
      remaining -= leg.metres;
    }
    const fraction = leg.metres === 0 ? 1 : Math.min(remaining / leg.metres, 1);
    return {
      lat: leg.from.lat + (leg.to.lat - leg.from.lat) * fraction,
      lng: leg.from.lng + (leg.to.lng - leg.from.lng) * fraction,
      speed: options.speedMetresPerSecond,
      heading: leg.heading,
      recorded_at: new Date(start + index * options.intervalSeconds * MILLISECONDS_PER_SECOND).toISOString(),
    };
  });
}
