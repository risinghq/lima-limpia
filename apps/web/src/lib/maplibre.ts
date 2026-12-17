import type { FeatureCollection } from 'geojson';
import * as maplibregl from 'maplibre-gl';

import 'maplibre-gl/dist/maplibre-gl.css';

// MapLibre finds its worker next to its own module, but the bundler moves that module into a
// chunk. This URL makes the bundler emit the worker file and gives MapLibre its address.
maplibregl.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);

export { maplibregl };

// The Android app uses the same free, keyless styles. OpenStreetMap's own tile servers forbid
// heavy public traffic.
const LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export const LIMA_CENTER: [number, number] = [-77.0428, -12.0464];
export const CITY_ZOOM = 11;
export const STREET_ZOOM = 15;

// MapLibre paint cannot read CSS variables: these are the sRGB values of the
// light-theme --primary, a lighter step of it, --warning and --destructive in globals.css.
export const PRIMARY = '#007277';
export const PRIMARY_IDLE = '#6ba4a7';
export const PICKUP = '#a06604';
export const MISSED = '#c92f33';

export const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

export function basemapStyle(): string {
  return window.matchMedia(DARK_QUERY).matches ? DARK_STYLE : LIGHT_STYLE;
}

// A style swap drops every source and layer, so callers add theirs on 'style.load', which
// fires for the first style and for each swap.
export function followColorScheme(map: maplibregl.Map): () => void {
  const query = window.matchMedia(DARK_QUERY);
  const swap = () => map.setStyle(basemapStyle(), { diff: false });
  query.addEventListener('change', swap);
  return () => query.removeEventListener('change', swap);
}

export function setData(map: maplibregl.Map, source: string, data: FeatureCollection): void {
  (map.getSource(source) as maplibregl.GeoJSONSource | undefined)?.setData(data);
}
