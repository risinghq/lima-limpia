'use client';

import type { GeoJSONSource, LngLatBoundsLike } from 'maplibre-gl';
import * as maplibregl from 'maplibre-gl';

import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';

import type { LatLng, PublicPosition, PublicRouteDetail } from '@/lib/api-contract/public';

// The Android app uses the same free, keyless style. OpenStreetMap's own tile servers forbid
// heavy public traffic.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const LIMA_CENTER: [number, number] = [-77.0428, -12.0464];
const CITY_ZOOM = 11;
const STREET_ZOOM = 15;
// The bottom clears the attribution, which MapLibre shows open until the first drag.
const FIT_PADDING = { top: 48, right: 48, bottom: 80, left: 48 };
// MapLibre paint cannot read CSS variables: these are the sRGB values of the
// light-theme --primary, a lighter step of it, and --warning in globals.css.
const PRIMARY = '#007277';
const PRIMARY_IDLE = '#6ba4a7';
const PICKUP = '#a06604';
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

// MapLibre finds its worker next to its own module, but the bundler moves that module into a
// chunk. This URL makes the bundler emit the worker file and gives MapLibre its address.
maplibregl.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);

interface MapCanvasProps {
  positions: PublicPosition[];
  route: PublicRouteDetail | null;
  point: LatLng | null;
  onPick: (point: LatLng) => void;
  onSelectRoute: (routeId: string) => void;
}

function pointFeatures(points: LatLng[], properties: (index: number) => GeoJSON.GeoJsonProperties = () => ({})) {
  return {
    type: 'FeatureCollection',
    features: points.map(({ lat, lng }, index) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lng, lat] },
      properties: properties(index),
    })),
  } satisfies GeoJSON.FeatureCollection;
}

function truckFeatures(positions: PublicPosition[], routeId: string | null): GeoJSON.FeatureCollection {
  return pointFeatures(positions, (index) => ({
    routeId: positions[index].route_id,
    selected: positions[index].route_id === routeId,
  }));
}

function lineFeatures(route: PublicRouteDetail | null): GeoJSON.FeatureCollection {
  if (!route || route.path.length < 2) {
    return EMPTY;
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: route.path.map(({ lat, lng }) => [lng, lat]) },
        properties: {},
      },
    ],
  };
}

function routeBounds(route: PublicRouteDetail): LngLatBoundsLike | null {
  const points = route.path.length > 0 ? route.path : route.stops;
  if (points.length === 0) {
    return null;
  }
  const bounds = new maplibregl.LngLatBounds();
  for (const { lat, lng } of points) {
    bounds.extend([lng, lat]);
  }
  return bounds;
}

function addLayers(map: maplibregl.Map): void {
  map.addSource('route', { type: 'geojson', data: EMPTY });
  map.addSource('stops', { type: 'geojson', data: EMPTY });
  map.addSource('trucks', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'route-line',
    type: 'line',
    source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': PRIMARY, 'line-width': 5, 'line-opacity': 0.75 },
  });
  map.addLayer({
    id: 'route-stops',
    type: 'circle',
    source: 'stops',
    paint: {
      'circle-radius': 3,
      'circle-color': '#ffffff',
      'circle-stroke-color': PRIMARY,
      'circle-stroke-width': 2,
    },
  });
  map.addLayer({
    id: 'trucks',
    type: 'circle',
    source: 'trucks',
    paint: {
      'circle-radius': ['case', ['get', 'selected'], 10, 7],
      'circle-color': ['case', ['get', 'selected'], PRIMARY, PRIMARY_IDLE],
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 3,
    },
  });
}

function setData(map: maplibregl.Map, source: string, data: GeoJSON.FeatureCollection): void {
  (map.getSource(source) as GeoJSONSource | undefined)?.setData(data);
}

export function MapCanvas({ positions, route, point, onPick, onSelectRoute }: MapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  // The map is created once, so its handlers read the latest props through this ref.
  const latest = useRef({ positions, route, point, onPick, onSelectRoute });
  useEffect(() => {
    latest.current = { positions, route, point, onPick, onSelectRoute };
  });

  useEffect(() => {
    if (!container.current) {
      return;
    }
    const start = latest.current.point;
    const map = new maplibregl.Map({
      container: container.current,
      style: STYLE_URL,
      center: start ? [start.lng, start.lat] : LIMA_CENTER,
      zoom: start ? STREET_ZOOM : CITY_ZOOM,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      addLayers(map);
      const current = latest.current;
      setData(map, 'trucks', truckFeatures(current.positions, current.route?.id ?? null));
      setData(map, 'route', lineFeatures(current.route));
      setData(map, 'stops', pointFeatures(current.route?.stops ?? []));
    });
    map.on('click', (event: maplibregl.MapMouseEvent) => {
      const truck = map.getLayer('trucks') && map.queryRenderedFeatures(event.point, { layers: ['trucks'] })[0];
      if (truck) {
        latest.current.onSelectRoute(String(truck.properties.routeId));
        return;
      }
      latest.current.onPick({ lat: event.lngLat.lat, lng: event.lngLat.lng });
    });
    map.on('mouseenter', 'trucks', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'trucks', () => {
      map.getCanvas().style.cursor = '';
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current) {
      setData(mapRef.current, 'trucks', truckFeatures(positions, route?.id ?? null));
    }
  }, [positions, route]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    setData(map, 'route', lineFeatures(route));
    setData(map, 'stops', pointFeatures(route?.stops ?? []));
    const bounds = route ? routeBounds(route) : null;
    if (bounds) {
      map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: STREET_ZOOM });
    }
  }, [route]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    if (!point) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    marker.current ??= new maplibregl.Marker({ color: PICKUP });
    marker.current.setLngLat([point.lng, point.lat]).addTo(map);
    if (!map.getBounds().contains([point.lng, point.lat])) {
      map.easeTo({ center: [point.lng, point.lat], zoom: Math.max(map.getZoom(), STREET_ZOOM) });
    }
  }, [point]);

  return <div ref={container} className="h-full w-full" />;
}
