'use client';

import type { RoutePlanPreview, UncoveredArea } from '@lima-garbage/api-types';
import type { FeatureCollection } from 'geojson';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createPlannedRoute, previewPlan } from '@/features/route-planning/actions';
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
} from '@/lib/maplibre';

interface Point {
  lat: number;
  lng: number;
}

interface RoutePlannerProps {
  areas: UncoveredArea[];
}

const PREVIEW_DELAY_MS = 350;
const METERS_PER_KM = 1000;
const SECONDS_PER_MINUTE = 60;
const FOCUS_ZOOM = 14;

function toPoints(points: Point[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: points.map((point, index) => ({
      type: 'Feature',
      properties: { label: String(index) },
      geometry: { type: 'Point', coordinates: [point.lng, point.lat] },
    })),
  };
}

function toLine(path: Point[]): FeatureCollection {
  if (path.length < 2) {
    return EMPTY;
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: path.map((point) => [point.lng, point.lat]) },
      },
    ],
  };
}

function toAreas(areas: UncoveredArea[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: areas.map((area) => ({
      type: 'Feature',
      properties: { residents: area.residents },
      geometry: { type: 'Point', coordinates: [area.lng, area.lat] },
    })),
  };
}

function addLayers(map: maplibregl.Map): void {
  for (const id of ['areas', 'path', 'stops']) {
    map.addSource(id, { type: 'geojson', data: EMPTY });
  }
  map.addLayer({
    id: 'areas',
    type: 'circle',
    source: 'areas',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['get', 'residents'], 1, 8, 200, 28],
      'circle-color': MISSED,
      'circle-opacity': 0.25,
      'circle-stroke-color': MISSED,
      'circle-stroke-width': 1.5,
    },
  });
  map.addLayer({
    id: 'path',
    type: 'line',
    source: 'path',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': PRIMARY, 'line-width': 4 },
  });
  map.addLayer({
    id: 'stops',
    type: 'circle',
    source: 'stops',
    paint: { 'circle-radius': 6, 'circle-color': PICKUP, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 },
  });
}

function PlannerMap({
  areas,
  stops,
  path,
  focus,
  onAdd,
}: {
  areas: UncoveredArea[];
  stops: Point[];
  path: Point[];
  focus: Point | null;
  onAdd: (point: Point) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const latest = useRef({ areas, stops, path });
  const onAddRef = useRef(onAdd);
  useEffect(() => {
    latest.current = { areas, stops, path };
    onAddRef.current = onAdd;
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
    map.on('style.load', () => {
      showSpanishLabels(map);
      addLayers(map);
      draw(map, latest.current);
    });
    map.on('click', (event) => onAddRef.current({ lat: event.lngLat.lat, lng: event.lngLat.lng }));
    map.getCanvas().style.cursor = 'crosshair';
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
      draw(map, { areas, stops, path });
    }
  }, [areas, stops, path]);

  useEffect(() => {
    if (focus) {
      mapRef.current?.easeTo({ center: [focus.lng, focus.lat], zoom: FOCUS_ZOOM, duration: 400 });
    }
  }, [focus]);

  return <div ref={container} className="h-full w-full" />;
}

function draw(map: maplibregl.Map, data: { areas: UncoveredArea[]; stops: Point[]; path: Point[] }): void {
  setData(map, 'areas', toAreas(data.areas));
  setData(map, 'stops', toPoints(data.stops));
  setData(map, 'path', toLine(data.path));
}

function Readout({
  preview,
  pending,
  error,
}: {
  preview: RoutePlanPreview | null;
  pending: boolean;
  error: string | null;
}) {
  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }
  if (!preview) {
    return (
      <p className="text-sm text-muted-foreground">Haz clic en el mapa para marcar el inicio y luego cada parada.</p>
    );
  }
  const km = (preview.distance_m / METERS_PER_KM).toFixed(1);
  const minutes = Math.ceil(preview.duration_s / SECONDS_PER_MINUTE);
  return (
    <p className={pending ? 'text-sm opacity-60 transition-opacity' : 'text-sm transition-opacity'}>
      <span className="tabular-nums">{km} km</span> y <span className="tabular-nums">{minutes} min</span> por calle.
      Llega a <span className="tabular-nums">{preview.residents}</span> vecinos, de los cuales{' '}
      <span className="tabular-nums">{preview.uncovered_residents}</span> no tienen ruta hoy (
      <span className="tabular-nums">{preview.residents_per_km.toFixed(0)}</span> por km). Tendrá{' '}
      <span className="tabular-nums">{preview.collection_points}</span> puntos de entrega.
    </p>
  );
}

export function RoutePlanner({ areas }: RoutePlannerProps) {
  const router = useRouter();
  const [stops, setStops] = useState<Point[]>([]);
  const [preview, setPreview] = useState<RoutePlanPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [focus, setFocus] = useState<Point | null>(null);
  const [name, setName] = useState('');
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    if (stops.length < 2) {
      return;
    }
    let current = true;
    const timer = setTimeout(async () => {
      setPending(true);
      const [start, ...waypoints] = stops;
      const result = await previewPlan({ start, waypoints });
      if (!current) {
        return;
      }
      setPending(false);
      setPreview(result.preview ?? null);
      setError(result.error ?? null);
    }, PREVIEW_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [stops]);

  function edit(next: Point[]) {
    setStops(next);
    if (next.length < 2) {
      setPreview(null);
      setError(null);
    }
  }

  function save() {
    if (!preview) {
      return;
    }
    const [start, ...waypoints] = stops;
    startSaving(async () => {
      const result = await createPlannedRoute({
        name,
        start,
        waypoints,
        duration_minutes: Math.max(1, Math.ceil(preview.duration_s / SECONDS_PER_MINUTE)),
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push(result.id ? `/routes/${result.id}` : '/routes');
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="h-[28rem] overflow-hidden rounded-lg shadow-raised lg:h-[36rem]">
        <PlannerMap
          areas={areas}
          stops={stops}
          path={preview?.path ?? []}
          focus={focus}
          onAdd={(point) => edit([...stops, point])}
        />
      </div>
      <div className="space-y-5">
        <Readout preview={preview} pending={pending} error={error} />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={stops.length === 0} onClick={() => edit(stops.slice(0, -1))}>
            Deshacer
          </Button>
          <Button variant="ghost" size="sm" disabled={stops.length === 0} onClick={() => edit([])}>
            Borrar todo
          </Button>
        </div>
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <label htmlFor="route-name" className="text-sm font-medium">
            Nombre de la ruta
          </label>
          <Input id="route-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} />
          <Button type="submit" disabled={!preview || pending || saving || name.trim().length < 3}>
            {saving ? 'Guardando…' : 'Crear ruta'}
          </Button>
        </form>
        {areas.length > 0 ? (
          <div className="space-y-1">
            <h2 className="text-sm font-medium">Zonas sin ruta</h2>
            <ul className="divide-y text-sm">
              {areas.map((area) => (
                <li key={`${area.lat}:${area.lng}`}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between py-2 text-left hover:text-primary"
                    onClick={() => setFocus({ lat: area.lat, lng: area.lng })}
                  >
                    <span className="tabular-nums">{area.residents} vecinos</span>
                    <span className="text-xs text-muted-foreground">Ver en el mapa</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
