import type { DistrictScore } from '@lima-garbage/api-types';

import { formatCoverage } from '@/features/scorecard/format';

export const ORDER_KEYS = ['reportes', 'dias', 'puntualidad', 'cobertura', 'sin-atender'] as const;
export type OrderKey = (typeof ORDER_KEYS)[number];
export type Direction = 'asc' | 'desc';

/** Most useful direction the first time a column is chosen. */
const FIRST_DIRECTION: Record<OrderKey, Direction> = {
  reportes: 'desc',
  dias: 'desc',
  puntualidad: 'asc',
  cobertura: 'asc',
  'sin-atender': 'desc',
};

const value: Record<OrderKey, (district: DistrictScore) => number | null> = {
  reportes: (d) => d.open_reports,
  dias: (d) => d.median_days_to_resolve,
  puntualidad: (d) => d.on_time_share,
  cobertura: (d) => d.mean_coverage,
  'sin-atender': (d) => d.missed_stops,
};

export function parseOrder(key: string | string[] | undefined, dir: string | string[] | undefined) {
  const found = ORDER_KEYS.find((candidate) => candidate === key);
  if (found === undefined) {
    return null;
  }
  const direction: Direction = dir === 'asc' || dir === 'desc' ? dir : FIRST_DIRECTION[found];
  return { key: found, direction };
}

/** The link target of a column header: the first click picks its direction, the next one flips it. */
export function nextOrder(current: { key: OrderKey; direction: Direction } | null, key: OrderKey) {
  if (current?.key === key) {
    return { key, direction: current.direction === 'asc' ? ('desc' as const) : ('asc' as const) };
  }
  return { key, direction: FIRST_DIRECTION[key] };
}

/** Districts without a value for the column go last in either direction. */
export function sortDistricts(
  districts: DistrictScore[],
  order: { key: OrderKey; direction: Direction } | null,
): DistrictScore[] {
  if (order === null) {
    return districts;
  }
  const read = value[order.key];
  const sign = order.direction === 'asc' ? 1 : -1;
  return districts.toSorted((a, b) => {
    const [left, right] = [read(a), read(b)];
    if (left === null || right === null) {
      if (left === right) {
        return 0;
      }
      return left === null ? 1 : -1;
    }
    return sign * (left - right) || a.name.localeCompare(b.name, 'es');
  });
}

const days = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });

export function formatDays(count: number | null): string {
  return count === null ? 'Sin datos' : `${days.format(count)} ${count === 1 ? 'día' : 'días'}`;
}

/** One sentence that says how a district is doing on reports and punctuality. */
export function districtSentence(district: DistrictScore): string {
  const reports =
    district.open_reports === 0
      ? 'Sin reportes abiertos'
      : `${district.open_reports} ${district.open_reports === 1 ? 'reporte abierto' : 'reportes abiertos'}`;
  const resolve =
    district.median_days_to_resolve === null
      ? 'ninguno resuelto en el periodo'
      : `se resuelven en ${formatDays(district.median_days_to_resolve)}`;
  const punctual =
    district.on_time_share === null
      ? 'sin recorridos medidos'
      : `${formatCoverage(district.on_time_share)} de los recorridos llegó a tiempo`;
  return `${reports}, ${resolve}, ${punctual}.`;
}
