import { routeAnchors, type SeedRoute } from './route-anchors.ts';
import routeStops from './route-stops.json' with { type: 'json' };

export type { SeedRoute };

type SweptRoute = { stops: SeedRoute['stops']; collectedMeters: number };

const MINUTES_PER_KM = 7.5;

/** Collection routes across Lima: each anchor with the stops swept along the real street network. */
export const extraRoutes: readonly SeedRoute[] = routeAnchors.map((anchor) => {
  const swept = (routeStops as unknown as Record<string, SweptRoute>)[anchor.name];
  if (!swept) throw new Error(`route-stops.json has no stops for ${anchor.name}`);
  return {
    ...anchor,
    stops: swept.stops,
    durationMinutes: Math.round((swept.collectedMeters / 1000) * MINUTES_PER_KM),
  };
});

/**
 * The municipality that runs each route, by district slug. A route missing here belongs to the
 * seeded municipality, which stands for Cercado de Lima and Arequipa.
 */
export const routeDistricts: Readonly<Record<string, string>> = {
  'Ruta Miraflores Costa': 'miraflores',
  'Ruta San Isidro Financiero': 'san-isidro',
  'Ruta Barranco Bohemio': 'barranco',
  'Ruta Surco Monterrico': 'santiago-de-surco',
  'Ruta San Borja Sur': 'san-borja',
  'Ruta La Molina Universitaria': 'la-molina',
  'Ruta Jesús María Campo de Marte': 'jesus-maria',
  'Ruta Magdalena del Mar': 'magdalena-del-mar',
  'Ruta San Miguel Costanera': 'san-miguel',
  'Ruta Pueblo Libre Histórico': 'pueblo-libre',
  'Ruta Breña y Cercado Oeste': 'brena',
  'Ruta Rímac Alameda': 'rimac',
  'Ruta La Victoria Gamarra': 'la-victoria',
  'Ruta San Martín de Porres Norte': 'san-martin-de-porres',
  'Ruta Los Olivos Panamericana': 'los-olivos',
  'Ruta Comas Collique': 'comas',
  'Ruta San Juan de Lurigancho Este': 'san-juan-de-lurigancho',
  'Ruta Ate Vitarte': 'ate',
  'Ruta Chorrillos Villa': 'chorrillos',
  'Ruta Villa El Salvador Parque Industrial': 'villa-el-salvador',
};
