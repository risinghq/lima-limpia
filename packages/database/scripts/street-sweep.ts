export type Street = {
  name: string;
  /** The street can only be driven from its first vertex to its last. */
  oneWay?: boolean;
  /** Vertices as [lng, lat]. Streets that meet share an identical vertex. */
  coordinates: ReadonlyArray<readonly [number, number]>;
};

export type SweepStop = readonly [lat: number, lng: number, street: string];

export type Sweep = {
  stops: SweepStop[];
  /** Length of street the truck collects along, in metres. */
  collectedMeters: number;
};

type Node = { key: string; lat: number; lng: number };
type Edge = { from: Node; to: Node; name: string; meters: number; oneWay: boolean; used: boolean; key: string };

const EARTH_RADIUS_M = 6_371_000;
const TURN_LIMIT_DEGREES = 120;
const JUMP_LIMIT_M = 600;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

const round6 = (value: number) => Math.round(value * 1e6) / 1e6;

export function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dp = rad(b.lat - a.lat);
  const dl = rad(b.lng - a.lng);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function bearing(a: Node, b: Node): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Smallest angle between two bearings, 0 to 180. */
export function turn(from: number, to: number): number {
  const d = Math.abs(from - to) % 360;
  return d > 180 ? 360 - d : d;
}

function buildGraph(streets: readonly Street[], anchor: Node, radiusM: number, taken?: ReadonlySet<string>) {
  const nodes = new Map<string, Node>();
  const around = new Map<string, Edge[]>();
  const node = (lng: number, lat: number): Node => {
    const key = `${lng.toFixed(6)},${lat.toFixed(6)}`;
    let found = nodes.get(key);
    if (!found) {
      found = { key, lat, lng };
      nodes.set(key, found);
    }
    return found;
  };
  for (const street of streets) {
    for (let i = 1; i < street.coordinates.length; i += 1) {
      const start = street.coordinates[i - 1];
      const stop = street.coordinates[i];
      if (!start || !stop) continue;
      const [lng0, lat0] = start;
      const [lng1, lat1] = stop;
      const from = node(lng0, lat0);
      const to = node(lng1, lat1);
      if (from === to || meters(anchor, from) > radiusM || meters(anchor, to) > radiusM) continue;
      const key = from.key < to.key ? `${from.key}|${to.key}` : `${to.key}|${from.key}`;
      const edge: Edge = {
        key,
        from,
        to,
        name: street.name,
        meters: meters(from, to),
        oneWay: street.oneWay === true,
        used: taken?.has(key) ?? false,
      };
      for (const end of [from, to]) {
        const list = around.get(end.key);
        if (list) list.push(edge);
        else around.set(end.key, [edge]);
      }
    }
  }
  return { nodes, around };
}

/**
 * Walks the streets around `anchor` the way a collection truck drives them: each street segment
 * once, going on without turning back. Where the walk is boxed in, it jumps over streets already
 * collected to the nearest street that is not, and a jump further than JUMP_LIMIT_M ends the route.
 * Stops sit on the collected streets, every `spacingM` metres, in driving order.
 */
export function sweepStreets(
  streets: readonly Street[],
  anchor: { lat: number; lng: number },
  options: {
    radiusM: number;
    targetMeters: number;
    spacingM: number;
    /** Segments earlier sweeps collected. The sweep skips them and adds its own. */
    taken?: Set<string>;
  },
): Sweep {
  const origin: Node = { key: 'anchor', ...anchor };
  const { nodes, around } = buildGraph(streets, origin, options.radiusM, options.taken);
  const unused = (node: Node) => (around.get(node.key) ?? []).filter((edge) => !edge.used && canLeave(edge, node));

  let start: Node | undefined;
  let best = Infinity;
  for (const node of nodes.values()) {
    if (unused(node).length === 0) continue;
    const d = meters(origin, node);
    if (d < best || (d === best && node.key < (start?.key ?? ''))) {
      best = d;
      start = node;
    }
  }

  const stops: SweepStop[] = [];
  let collected = 0;
  let sinceStop = options.spacingM;
  let at = start;
  let heading: number | undefined;

  const emit = (edge: Edge, toward: Node, from: Node) => {
    let walked = 0;
    while (sinceStop + (edge.meters - walked) >= options.spacingM) {
      const step = options.spacingM - sinceStop;
      walked += step;
      sinceStop = 0;
      const t = edge.meters === 0 ? 1 : walked / edge.meters;
      stops.push([
        round6(from.lat + (toward.lat - from.lat) * t),
        round6(from.lng + (toward.lng - from.lng) * t),
        edge.name,
      ]);
    }
    sinceStop += edge.meters - walked;
  };

  while (at && collected < options.targetMeters) {
    const here: Node = at;
    const current = heading;
    const options_ = unused(here).map((edge) => {
      const next = edge.from === here ? edge.to : edge.from;
      const angle = current === undefined ? 0 : turn(current, bearing(here, next));
      return { edge, next, angle };
    });
    const forward = options_.filter((o) => o.angle <= TURN_LIMIT_DEGREES);
    const pool = forward.length > 0 ? forward : [];
    if (pool.length === 0) {
      const jump = nearestUnused(here, around, unused);
      if (!jump || jump.meters > JUMP_LIMIT_M) break;
      at = jump.node;
      heading = undefined;
      continue;
    }
    pool.sort((a, b) => a.angle - b.angle || (a.next.key < b.next.key ? -1 : 1));
    const pick = pool[0];
    if (!pick) break;
    pick.edge.used = true;
    options.taken?.add(pick.edge.key);
    emit(pick.edge, pick.next, here);
    collected += pick.edge.meters;
    heading = bearing(here, pick.next);
    at = pick.next;
  }

  return { stops, collectedMeters: Math.round(collected) };
}

const canLeave = (edge: Edge, node: Node) => !edge.oneWay || edge.from === node;

/** Nearest node, by straight distance, that still has an uncollected street. */
function nearestUnused(
  from: Node,
  around: Map<string, Edge[]>,
  unused: (node: Node) => Edge[],
): { node: Node; meters: number } | undefined {
  let best: { node: Node; meters: number } | undefined;
  for (const edges of around.values()) {
    for (const edge of edges) {
      if (edge.used) continue;
      for (const node of [edge.from, edge.to]) {
        if (!canLeave(edge, node)) continue;
        const d = meters(from, node);
        if (d > 0 && (!best || d < best.meters) && unused(node).length > 0) best = { node, meters: d };
      }
    }
  }
  return best;
}
