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
  missed?: Coordinate[][];
  hotspots?: Hotspot[];
}

const FIT_PADDING = 48;
const NO_PATH: Coordinate[] = [];
const NO_SECTIONS: Coordinate[][] = [];
const NO_HOTSPOTS: Hotspot[] = [];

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

function points(hotspots: Hotspot[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: hotspots.map((hotspot) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: position(hotspot) },
      properties: { reports: hotspot.reports },
    })),
  };
}

function addLayers(map: maplibregl.Map): void {
  for (const source of ['path', 'missed', 'hotspots']) {
    map.addSource(source, { type: 'geojson', data: EMPTY });
  }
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

export function ScorecardMap({ path = NO_PATH, missed = NO_SECTIONS, hotspots = NO_HOTSPOTS }: ScorecardMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  // The map is created once, so its style handler reads the latest data through this ref.
  const latest = useRef({ path, missed, hotspots });
  useEffect(() => {
    latest.current = { path, missed, hotspots };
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
    const { path: route, hotspots: spots } = latest.current;
    fit(map, route.length > 0 ? route : spots);
    map.on('style.load', () => {
      showSpanishLabels(map);
      addLayers(map);
      setData(map, 'path', lines([latest.current.path]));
      setData(map, 'missed', lines(latest.current.missed));
      setData(map, 'hotspots', points(latest.current.hotspots));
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
      setData(map, 'path', lines([path]));
      setData(map, 'missed', lines(missed));
      setData(map, 'hotspots', points(hotspots));
    }
  }, [path, missed, hotspots]);

  return <div ref={container} className="h-full w-full" />;
}
