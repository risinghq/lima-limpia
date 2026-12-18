'use client';

import type { PublicRouteDetail, TruckWithDetails as Truck } from '@lima-garbage/api-types';
import type { FeatureCollection } from 'geojson';
import { useEffect, useRef } from 'react';

import {
  basemapStyle,
  CITY_ZOOM,
  followColorScheme,
  LIMA_CENTER,
  maplibregl,
  PRIMARY,
  setData,
  showSpanishLabels,
  STREET_ZOOM,
} from '@/lib/maplibre';

type LocatedTruck = Truck & { lat: number; lng: number };

interface LiveMapProps {
  trucks: Truck[];
  routes: PublicRouteDetail[];
}

const FIT_PADDING = 48;

function located(trucks: Truck[]): LocatedTruck[] {
  return trucks.filter((t): t is LocatedTruck => typeof t.lat === 'number' && typeof t.lng === 'number');
}

function truckFeatures(trucks: LocatedTruck[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: trucks.map((truck) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [truck.lng, truck.lat] },
      properties: { id: truck.id },
    })),
  };
}

function routeFeatures(routes: PublicRouteDetail[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: routes
      .filter((route) => route.path.length >= 2)
      .map((route) => ({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: route.path.map(({ lat, lng }) => [lng, lat]) },
        properties: { id: route.id },
      })),
  };
}

function addLayers(map: maplibregl.Map): void {
  map.addSource('routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'routes',
    type: 'line',
    source: 'routes',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': PRIMARY, 'line-width': 3, 'line-opacity': 0.6 },
  });
  map.addSource('trucks', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'trucks',
    type: 'circle',
    source: 'trucks',
    paint: {
      'circle-radius': 8,
      'circle-color': PRIMARY,
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 3,
    },
  });
}

function fitTrucks(map: maplibregl.Map, trucks: LocatedTruck[]): void {
  if (trucks.length === 0) {
    return;
  }
  const bounds = new maplibregl.LngLatBounds();
  for (const { lat, lng } of trucks) {
    bounds.extend([lng, lat]);
  }
  map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: STREET_ZOOM, duration: 0 });
}

// Built from text nodes, so a truck name can never inject markup.
function popupContent(truck: Truck): HTMLElement {
  const root = document.createElement('div');
  const line = (text: string, className: string) => {
    const element = document.createElement('p');
    element.className = className;
    element.textContent = text;
    root.append(element);
  };
  line(truck.name, 'text-sm font-medium');
  line(`Placa ${truck.license_plate}`, 'text-sm text-muted-foreground');
  if (truck.driver_name) {
    line(`Conductor: ${truck.driver_name}`, 'text-sm text-muted-foreground');
  }
  return root;
}

export function LiveMap({ trucks, routes }: LiveMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  // The map is created once, so its handlers read the latest trucks through this ref.
  const latest = useRef(trucks);
  const latestRoutes = useRef(routes);
  useEffect(() => {
    latest.current = trucks;
    latestRoutes.current = routes;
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
    if (window.matchMedia('(min-width: 1024px)').matches) {
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    }
    fitTrucks(map, located(latest.current));
    map.on('style.load', () => {
      showSpanishLabels(map);
      addLayers(map);
      setData(map, 'routes', routeFeatures(latestRoutes.current));
      setData(map, 'trucks', truckFeatures(located(latest.current)));
    });
    map.on('click', 'trucks', (event) => {
      const id = event.features?.[0]?.properties.id;
      const truck = latest.current.find((t) => t.id === id);
      if (truck && typeof truck.lat === 'number' && typeof truck.lng === 'number') {
        new maplibregl.Popup({ offset: 14, closeButton: false })
          .setLngLat([truck.lng, truck.lat])
          .setDOMContent(popupContent(truck))
          .addTo(map);
      }
    });
    map.on('mouseenter', 'trucks', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'trucks', () => {
      map.getCanvas().style.cursor = '';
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
    if (mapRef.current) {
      setData(mapRef.current, 'trucks', truckFeatures(located(trucks)));
    }
  }, [trucks]);

  useEffect(() => {
    if (mapRef.current) {
      setData(mapRef.current, 'routes', routeFeatures(routes));
    }
  }, [routes]);

  const missing = trucks.length - located(trucks).length;

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      {missing > 0 && (
        <p className="absolute start-3 top-3 rounded-md bg-popover px-3 py-1.5 text-sm text-popover-foreground shadow-overlay">
          {missing === trucks.length
            ? 'Ningún camión envía su ubicación'
            : `${missing} de ${trucks.length} camiones sin ubicación`}
        </p>
      )}
    </div>
  );
}
