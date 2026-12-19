'use client';

import type { LatLng, PublicDistrict, PublicPosition, PublicRouteDetail } from '@lima-garbage/api-types';
import type { FeatureCollection, GeoJsonProperties, MultiPolygon } from 'geojson';
import { useEffect, useRef } from 'react';

import {
  basemapStyle,
  CITY_ZOOM,
  EMPTY,
  followColorScheme,
  LIMA_CENTER,
  maplibregl,
  PICKUP,
  PRIMARY,
  PRIMARY_IDLE,
  setData,
  showSpanishLabels,
  STREET_ZOOM,
} from '@/lib/maplibre';

import { isLate } from './format';

// The panel floats over the map: a 380px card on the left from the md breakpoint, a sheet over the
// lower 52% of the screen below it. Fitting keeps the route clear of it. The bottom edge also clears
// the attribution, which MapLibre shows open until the first drag.
const DESKTOP_QUERY = '(min-width: 768px)';
const PANEL_WIDTH = 380 + 16;

function fitPadding() {
  if (window.matchMedia(DESKTOP_QUERY).matches) {
    return { top: 48, right: 64, bottom: 80, left: PANEL_WIDTH + 48 };
  }
  return { top: 64, right: 32, bottom: window.innerHeight * 0.52 + 32, left: 32 };
}

interface MapCanvasProps {
  positions: PublicPosition[];
  routes: PublicRouteDetail[];
  districts: PublicDistrict[];
  selected: string | null;
  point: LatLng | null;
  onPick: (point: LatLng) => void;
  onSelectRoute: (routeId: string) => void;
}

function pointFeatures(points: LatLng[], properties: (index: number) => GeoJsonProperties = () => ({})) {
  return {
    type: 'FeatureCollection',
    features: points.map(({ lat, lng }, index) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lng, lat] },
      properties: properties(index),
    })),
  } satisfies FeatureCollection;
}

function districtFeatures(districts: PublicDistrict[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: districts.map((district) => ({
      type: 'Feature',
      geometry: district.area as MultiPolygon,
      properties: { name: district.municipality_name },
    })),
  };
}

function truckFeatures(positions: PublicPosition[], routeId: string | null): FeatureCollection {
  return pointFeatures(positions, (index) => ({
    routeId: positions[index].route_id,
    selected: positions[index].route_id === routeId,
  }));
}

/** Where the plan puts each late truck of the selected route now, and a link to where it is. */
function planFeatures(positions: PublicPosition[], routeId: string | null): FeatureCollection {
  const late = positions.filter((position) => position.route_id === routeId && isLate(position));
  return {
    type: 'FeatureCollection',
    features: late.flatMap((position) => [
      {
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [position.expected_lng, position.expected_lat] },
        properties: {},
      },
      {
        type: 'Feature' as const,
        geometry: {
          type: 'LineString' as const,
          coordinates: [
            [position.expected_lng, position.expected_lat],
            [position.lng, position.lat],
          ],
        },
        properties: {},
      },
    ]),
  };
}

/** Collection points of every route. The truck's path is staff-only, so the public map draws points. */
function stopFeatures(routes: PublicRouteDetail[], selected: string | null): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: routes.flatMap((route) =>
      route.stops.map(({ lat, lng, name }) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [lng, lat] },
        properties: {
          routeId: route.id,
          name,
          selected: route.id === selected,
          muted: selected !== null && route.id !== selected,
        },
      })),
    ),
  };
}

function networkBounds(routes: PublicRouteDetail[]): maplibregl.LngLatBoundsLike | null {
  const bounds = new maplibregl.LngLatBounds();
  let any = false;
  for (const route of routes) {
    for (const { lat, lng } of route.stops) {
      bounds.extend([lng, lat]);
      any = true;
    }
  }
  return any ? bounds : null;
}

function routeBounds(route: PublicRouteDetail): maplibregl.LngLatBoundsLike | null {
  const points = route.stops;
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
  map.addSource('districts', { type: 'geojson', data: EMPTY });
  map.addSource('stops', { type: 'geojson', data: EMPTY });
  map.addSource('trucks', { type: 'geojson', data: EMPTY });
  map.addSource('plan', { type: 'geojson', data: EMPTY });
  // District limits sit under every route layer. They only frame the network, so they stay faint.
  map.addLayer({
    id: 'district-fill',
    type: 'fill',
    source: 'districts',
    paint: { 'fill-color': PRIMARY, 'fill-opacity': 0.04 },
  });
  map.addLayer({
    id: 'district-limit',
    type: 'line',
    source: 'districts',
    layout: { 'line-join': 'round' },
    paint: {
      'line-color': PRIMARY,
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 2],
      'line-opacity': 0.45,
      'line-dasharray': [3, 2],
    },
  });
  map.addLayer({
    id: 'route-stops',
    type: 'circle',
    source: 'stops',
    paint: {
      'circle-radius': [
        'interpolate',
        ['linear'],
        ['zoom'],
        11,
        ['case', ['get', 'selected'], 3, 2],
        18,
        ['case', ['get', 'selected'], 6, 4],
      ],
      'circle-color': '#ffffff',
      'circle-stroke-color': PRIMARY,
      'circle-stroke-width': ['case', ['get', 'selected'], 2, 1.5],
      'circle-opacity': ['case', ['get', 'muted'], 0.4, 1],
      'circle-stroke-opacity': ['case', ['get', 'muted'], 0.4, 1],
    },
  });
  // The plan marker is a hollow ring joined to the truck by a dashed line: "it should be here".
  map.addLayer({
    id: 'plan-link',
    type: 'line',
    source: 'plan',
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round' },
    paint: { 'line-color': PRIMARY, 'line-width': 2, 'line-dasharray': [1, 2], 'line-opacity': 0.7 },
  });
  map.addLayer({
    id: 'plan-ring',
    type: 'circle',
    source: 'plan',
    filter: ['==', ['geometry-type'], 'Point'],
    paint: {
      'circle-radius': 9,
      'circle-color': '#ffffff',
      'circle-opacity': 0.9,
      'circle-stroke-color': PRIMARY,
      'circle-stroke-width': 2.5,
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

export function MapCanvas({ positions, routes, districts, selected, point, onPick, onSelectRoute }: MapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  // The map is created once, so its handlers read the latest props through this ref.
  const latest = useRef({ positions, routes, districts, selected, point, onPick, onSelectRoute });
  useEffect(() => {
    latest.current = { positions, routes, districts, selected, point, onPick, onSelectRoute };
  });

  useEffect(() => {
    if (!container.current) {
      return;
    }
    const start = latest.current.point;
    const map = new maplibregl.Map({
      container: container.current,
      style: basemapStyle(),
      center: start ? [start.lng, start.lat] : LIMA_CENTER,
      zoom: start ? STREET_ZOOM : CITY_ZOOM,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('style.load', () => {
      showSpanishLabels(map);
      addLayers(map);
      const current = latest.current;
      setData(map, 'districts', districtFeatures(current.districts));
      setData(map, 'trucks', truckFeatures(current.positions, current.selected));
      setData(map, 'plan', planFeatures(current.positions, current.selected));
      setData(map, 'stops', stopFeatures(current.routes, current.selected));
    });
    map.on('click', (event: maplibregl.MapMouseEvent) => {
      const truck = map.getLayer('trucks') && map.queryRenderedFeatures(event.point, { layers: ['trucks'] })[0];
      if (truck) {
        latest.current.onSelectRoute(String(truck.properties.routeId));
        return;
      }
      const stop =
        map.getLayer('route-stops') && map.queryRenderedFeatures(event.point, { layers: ['route-stops'] })[0];
      if (stop) {
        latest.current.onSelectRoute(String(stop.properties.routeId));
        return;
      }
      latest.current.onPick({ lat: event.lngLat.lat, lng: event.lngLat.lng });
    });
    for (const layer of ['trucks', 'route-stops']) {
      map.on('mouseenter', layer, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = '';
      });
    }
    const stopFollowing = followColorScheme(map);
    mapRef.current = map;
    return () => {
      stopFollowing();
      map.remove();
      mapRef.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current) {
      setData(mapRef.current, 'districts', districtFeatures(districts));
    }
  }, [districts]);

  useEffect(() => {
    if (mapRef.current) {
      setData(mapRef.current, 'trucks', truckFeatures(positions, selected));
      setData(mapRef.current, 'plan', planFeatures(positions, selected));
    }
  }, [positions, selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    setData(map, 'stops', stopFeatures(routes, selected));
  }, [routes, selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || latest.current.point) {
      return;
    }
    const route = latest.current.routes.find((candidate) => candidate.id === selected);
    const bounds = route ? routeBounds(route) : networkBounds(latest.current.routes);
    if (bounds) {
      map.fitBounds(bounds, { padding: fitPadding(), maxZoom: STREET_ZOOM, duration: 600 });
    }
  }, [selected]);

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
      map.easeTo({
        center: [point.lng, point.lat],
        zoom: Math.max(map.getZoom(), STREET_ZOOM),
        padding: fitPadding(),
      });
    }
  }, [point]);

  return <div ref={container} className="h-full w-full" />;
}
