'use client';

import type { Hotspot } from '@lima-garbage/api-types';
import type { FeatureCollection, Position } from 'geojson';
import { useEffect, useRef } from 'react';

import {
  basemapStyle,
  CITY_ZOOM,
  EMPTY,
  followColorScheme,
  LIMA_CENTER,
  maplibregl,
  MISSED,
  PICKUP,
  PRIMARY,
  PRIMARY_IDLE,
  setData,
  showSpanishLabels,
  STREET_ZOOM,
} from '@/lib/maplibre';

interface Coordinate {
  lat: number;
  lng: number;
}

export interface ScorecardMapProps {
  path?: Coordinate[];
  /** An earlier path for the same stops, drawn faint and dashed under the route. */
  previous?: Coordinate[];
  missed?: Coordinate[][];
  hotspots?: Hotspot[];
  /** Last known truck positions. */
  trucks?: Coordinate[];
}

const FIT_PADDING = 48;
const NO_PATH: Coordinate[] = [];
const NO_SECTIONS: Coordinate[][] = [];
const NO_HOTSPOTS: Hotspot[] = [];
const NO_TRUCKS: Coordinate[] = [];

function position({ lat, lng }: Coordinate): Position {
  return [lng, lat];
}

function lines(sections: Coordinate[][]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: sections
      .filter((section) => section.length > 1)
      .map((section) => ({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: section.map(position) },
        properties: {},
      })),
  };
}

function points(spots: (Coordinate & { reports?: number })[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: spots.map((spot) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: position(spot) },
      properties: { reports: spot.reports ?? 0 },
    })),
  };
}

function addLayers(map: maplibregl.Map): void {
  for (const source of ['previous', 'path', 'missed', 'hotspots', 'trucks']) {
    map.addSource(source, { type: 'geojson', data: EMPTY });
  }
  map.addLayer({
    id: 'previous',
    type: 'line',
    source: 'previous',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': PRIMARY_IDLE, 'line-width': 3, 'line-dasharray': [2, 2] },
  });
  map.addLayer({
    id: 'path',
    type: 'line',
    source: 'path',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': PRIMARY, 'line-width': 4 },
  });
  // Drawn wider than the route so a missed section reads over it.
  map.addLayer({
    id: 'missed',
    type: 'line',
    source: 'missed',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': MISSED, 'line-width': 7 },
  });
  map.addLayer({
    id: 'hotspots',
    type: 'circle',
    source: 'hotspots',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['get', 'reports'], 1, 6, 20, 18],
      'circle-color': PICKUP,
      'circle-opacity': 0.6,
      'circle-stroke-color': PICKUP,
      'circle-stroke-width': 2,
    },
  });
  map.addLayer({
    id: 'trucks',
    type: 'circle',
    source: 'trucks',
    paint: {
      'circle-radius': 6,
      'circle-color': PRIMARY,
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 2,
    },
  });
}

function draw(map: maplibregl.Map, data: Required<ScorecardMapProps>): void {
  setData(map, 'previous', lines([data.previous]));
  setData(map, 'path', lines([data.path]));
  setData(map, 'missed', lines(data.missed));
  setData(map, 'hotspots', points(data.hotspots));
  setData(map, 'trucks', points(data.trucks));
}

function fit(map: maplibregl.Map, coordinates: Coordinate[]): void {
  if (coordinates.length === 0) {
    return;
  }
  const bounds = new maplibregl.LngLatBounds();
  for (const coordinate of coordinates) {
    bounds.extend(position(coordinate) as [number, number]);
  }
  map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: STREET_ZOOM, duration: 0 });
}

export function ScorecardMap({
  path = NO_PATH,
  previous = NO_PATH,
  missed = NO_SECTIONS,
  hotspots = NO_HOTSPOTS,
  trucks = NO_TRUCKS,
}: ScorecardMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  // The map is created once, so its style handler reads the latest data through this ref.
  const latest = useRef({ path, previous, missed, hotspots, trucks });
  useEffect(() => {
    latest.current = { path, previous, missed, hotspots, trucks };
  });

  useEffect(() => {
    if (!container.current) {
      return;
    }
    const map = new maplibregl.Map({
      container: container.current,
      style: basemapStyle(),
      center: LIMA_CENTER,
      zoom: CITY_ZOOM,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    const { path: route, hotspots: spots, trucks: fleet } = latest.current;
    fit(map, route.length > 0 ? route : [...spots, ...fleet]);
    map.on('style.load', () => {
      showSpanishLabels(map);
      addLayers(map);
      draw(map, latest.current);
    });
    const stopFollowing = followColorScheme(map);
    mapRef.current = map;
    return () => {
      stopFollowing();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map?.isStyleLoaded()) {
      draw(map, { path, previous, missed, hotspots, trucks });
    }
  }, [path, previous, missed, hotspots, trucks]);

  return <div ref={container} className="h-full w-full" />;
}
