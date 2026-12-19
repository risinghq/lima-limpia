import { beforeAll, describe, expect, test } from 'bun:test';

import type { PublicRoute, PublicSchedule } from '@lima-garbage/api-types';

import './fake-api';
import { NextRequest } from 'next/server';

import { arrivalText, nextPickup, scheduleSummary, searchRoutes } from '../src/features/public-map/format';
import { mapViewQuery, parseMapView } from '../src/features/public-map/params';

const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;

function route(name: string, municipalityName: string): PublicRoute {
  return {
    id: name,
    name,
    estimated_duration_minutes: 90,
    municipality_id: 'm',
    municipality_name: municipalityName,
    schedules: [],
  };
}

describe('arrival wording', () => {
  // 23:30 in Lima is already the next UTC day, so a UTC calendar would say "mañana".
  const lateEvening = new Date('2026-12-17T04:30:00Z');

  test('a pass later the same Lima evening is today', () => {
    const { headline } = arrivalText(
      {
        status: 'scheduled',
        next_pass_at: '2026-12-17T04:50:00Z',
        route_id: 'r',
        route_name: 'Ruta 1',
        municipality_name: 'Surco',
        distance_m: 80,
      },
      lateEvening,
    );
    expect(headline).toBe('Pasa hoy ~23:50');
  });

  test('a pass two Lima days ahead names the weekday', () => {
    const { headline } = arrivalText(
      {
        status: 'scheduled',
        next_pass_at: '2026-12-18T12:00:00Z',
        route_id: 'r',
        route_name: 'Ruta 1',
        municipality_name: 'Surco',
        distance_m: 80,
      },
      lateEvening,
    );
    expect(headline).toBe('Pasa el viernes ~07:00');
  });

  test('a truck a minute away is arriving', () => {
    const { headline, detail } = arrivalText(
      {
        status: 'approaching',
        eta_minutes: 1,
        truck_id: 't',
        truck_name: 'Camión 3',
        route_id: 'r',
        route_name: 'Ruta 1',
        municipality_name: 'Surco',
        distance_m: 80,
      },
      lateEvening,
    );
    expect(headline).toBe('El camión está llegando');
    expect(detail).toBe('Camión 3 · Ruta 1');
  });
});

describe('next pickup', () => {
  // Thursday 2026-12-17 10:00 in Lima (15:00Z).
  const now = new Date('2026-12-17T15:00:00Z');
  const at = (day_of_week: number, start_time: string) => ({ day_of_week, start_time }) as PublicSchedule;

  test.each([
    ['later today', [at(4, '18:00:00')], 'hoy 18:00'],
    ['tomorrow when today already started', [at(4, '07:00:00'), at(5, '06:30:00')], 'mañana 06:30'],
    ['the same weekday next week', [at(4, '07:00:00')], 'el jueves 07:00'],
    ['the earliest start of a later day', [at(0, '09:00:00'), at(0, '07:00:00')], 'el domingo 07:00'],
    ['no schedule', [], null],
  ])('%s', (_name, schedules, expected) => {
    expect(nextPickup(schedules, now)).toBe(expected);
  });
});

describe('route list', () => {
  test('schedules group by start time with Monday first', () => {
    expect(
      scheduleSummary([
        { day_of_week: 0, start_time: '07:00' },
        { day_of_week: 3, start_time: '07:00' },
        { day_of_week: 1, start_time: '07:00' },
        { day_of_week: 6, start_time: '06:30' },
      ]),
    ).toBe('Sáb · 06:30 / Lun, Mié, Dom · 07:00');
  });

  test('search ignores case and accents across name and district', () => {
    const routes = [route('Ruta Norte', 'Jesús María'), route('Ruta Sur', 'Surco')];
    expect(searchRoutes(routes, 'jesus norte').map((match) => match.name)).toEqual(['Ruta Norte']);
  });
});

describe('shared map link', () => {
  test('a view survives the round trip through its query string', () => {
    const view = { routeId: 'abc', point: { lat: -12.046_412_3, lng: -77.0428 } };
    const query = new URLSearchParams(mapViewQuery(view));
    expect(parseMapView(Object.fromEntries(query))).toEqual({
      routeId: 'abc',
      point: { lat: -12.046_41, lng: -77.0428 },
    });
  });

  test('an out-of-range point is dropped and the route kept', () => {
    expect(parseMapView({ ruta: 'abc', lat: '-120', lng: '-77' })).toEqual({ routeId: 'abc', point: null });
  });
});

describe('public API proxy', () => {
  let get: (request: NextRequest) => Promise<Response>;

  beforeAll(async () => {
    ({ GET: get } = await import('../src/app/api/public/[...path]/route'));
  });

  test('forwards the path and query and keeps the API cache header', async () => {
    const positions = await get(new NextRequest('http://localhost:3000/api/public/positions'));
    expect(positions.status).toBe(HTTP_OK);
    expect(positions.headers.get('cache-control')).toBe('public, max-age=5, s-maxage=5');

    const arrivals = await get(new NextRequest('http://localhost:3000/api/public/arrivals?lat=-12.1&lng=-77'));
    expect(await arrivals.json()).toEqual({ data: { lat: '-12.1', lng: '-77' } });
  });

  test('passes an API status through', async () => {
    const missing = await get(new NextRequest('http://localhost:3000/api/public/routes/nope'));
    expect(missing.status).toBe(HTTP_NOT_FOUND);
  });
});
