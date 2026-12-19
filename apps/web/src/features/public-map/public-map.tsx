'use client';

import type { Arrival, LatLng, PublicDistrict, PublicPosition, PublicRouteDetail } from '@lima-garbage/api-types';
import { IconArrowLeft, IconCurrentLocation, IconSearch, IconShare2, IconX } from '@tabler/icons-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';

import { Logo } from '@/components/common/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { age, arrivalText, isLate, lateText, nextPickup, scheduleSummary, searchRoutes, truckCount } from './format';
import { type Load, useArrivals, useNow, usePositions } from './hooks';
import { type MapView, mapViewQuery } from './params';

const MapCanvas = dynamic(() => import('./map-canvas').then((m) => m.MapCanvas), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-muted" />,
});

interface PublicMapProps {
  routes: PublicRouteDetail[] | null;
  districts: PublicDistrict[] | null;
  initialView: MapView;
}

const NO_POSITIONS: PublicPosition[] = [];
const NO_ROUTES: PublicRouteDetail[] = [];
const NO_DISTRICTS: PublicDistrict[] = [];
// Relative times ("hace 20 s", "Pasa hoy") refresh as often as truck positions do.
const CLOCK_INTERVAL_MS = 5000;

export function PublicMap({ routes, districts, initialView }: PublicMapProps) {
  const [view, setView] = useState(initialView);
  const positions = usePositions();
  const route = useMemo(
    () => routes?.find((candidate) => candidate.id === view.routeId) ?? null,
    [routes, view.routeId],
  );
  const arrivals = useArrivals(view.point);
  const trucks = positions.status === 'ok' ? positions.data : NO_POSITIONS;

  // The URL is the share link, so it always holds the current view. replaceState keeps the
  // back button for leaving the page instead of stepping through taps.
  const show = useCallback((next: MapView) => {
    setView(next);
    window.history.replaceState(null, '', `${window.location.pathname}${mapViewQuery(next)}`);
  }, []);

  const pick = useCallback((point: LatLng) => show({ ...view, point }), [show, view]);
  const selectRoute = useCallback((routeId: string | null) => show({ ...view, routeId }), [show, view]);

  return (
    <div className="fixed inset-0">
      <div className="absolute inset-0">
        <MapCanvas
          positions={trucks}
          routes={routes ?? NO_ROUTES}
          districts={districts ?? NO_DISTRICTS}
          selected={view.routeId}
          point={view.point}
          onPick={pick}
          onSelectRoute={selectRoute}
        />
      </div>
      <aside className="absolute inset-x-0 bottom-0 flex h-[52dvh] flex-col gap-6 overflow-y-auto rounded-t-2xl border-t bg-background/95 px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur md:inset-x-auto md:top-4 md:bottom-4 md:left-4 md:h-auto md:w-[380px] md:rounded-2xl md:border md:px-5">
        <Brand />
        <PickupSection view={view} arrivals={arrivals} onPick={pick} onClear={() => show({ ...view, point: null })} />
        <section className="flex flex-col gap-3" aria-labelledby="routes-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="routes-heading" className="text-base font-semibold">
              Rutas
            </h2>
            <LiveCount positions={positions} />
          </div>
          {view.routeId ? (
            <RouteDetail
              route={route}
              trucks={trucks.filter((truck) => truck.route_id === view.routeId)}
              onBack={() => selectRoute(null)}
            />
          ) : (
            <RouteList routes={routes} trucks={trucks} onSelect={selectRoute} />
          )}
        </section>
      </aside>
    </div>
  );
}

function Brand() {
  return (
    <header className="flex items-center justify-between gap-3">
      <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
        <Logo className="size-6" />
        Lima Limpia
      </Link>
      <nav className="flex items-center gap-1 text-sm">
        <Link href="/blog" className="rounded-md px-2 py-1.5 text-muted-foreground hover:text-foreground">
          Blog
        </Link>
        <Link href="/signin" className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">
          Ingresar
        </Link>
      </nav>
    </header>
  );
}

function LiveCount({ positions }: { positions: Load<PublicPosition[]> }) {
  if (positions.status === 'loading') {
    return <span className="text-sm text-muted-foreground">Buscando camiones…</span>;
  }
  if (positions.status === 'error') {
    return <span className="text-sm text-destructive">No pudimos ver los camiones</span>;
  }
  return (
    <span className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
      {positions.data.length > 0 && <span className="size-2 rounded-full bg-primary" aria-hidden={true} />}
      {truckCount(positions.data.length)}
    </span>
  );
}

interface PickupSectionProps {
  view: MapView;
  arrivals: Load<Arrival[]> | null;
  onPick: (point: LatLng) => void;
  onClear: () => void;
}

type Locating = 'idle' | 'busy' | 'failed';

function PickupSection({ view, arrivals, onPick, onClear }: PickupSectionProps) {
  const [locating, setLocating] = useState<Locating>('idle');

  function locate() {
    if (!('geolocation' in navigator)) {
      setLocating('failed');
      return;
    }
    setLocating('busy');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating('idle');
        onPick({ lat: coords.latitude, lng: coords.longitude });
      },
      () => setLocating('failed'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby="pickup-heading">
      <div className="flex items-center justify-between gap-3">
        <h1 id="pickup-heading" className="text-base font-semibold text-balance">
          ¿Cuándo pasa el camión?
        </h1>
        <ShareButton view={view} />
      </div>
      {view.point ? (
        <>
          <Arrivals arrivals={arrivals} />
          <Button variant="ghost" size="sm" className="self-start" onClick={onClear}>
            <IconX aria-hidden={true} />
            Quitar mi punto
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Toca tu calle en el mapa o usa tu ubicación.</p>
          <Button className="h-11" onClick={locate} disabled={locating === 'busy'}>
            <IconCurrentLocation aria-hidden={true} />
            {locating === 'busy' ? 'Buscando tu ubicación…' : 'Usar mi ubicación'}
          </Button>
          {locating === 'failed' && (
            <p className="text-sm text-destructive" role="alert">
              No pudimos ver tu ubicación. Toca tu calle en el mapa.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Arrivals({ arrivals }: { arrivals: PickupSectionProps['arrivals'] }) {
  const now = useNow(CLOCK_INTERVAL_MS);
  if (!arrivals || arrivals.status === 'loading') {
    return <div className="h-16 animate-pulse rounded-lg bg-muted" />;
  }
  if (arrivals.status === 'error') {
    return (
      <p className="text-sm text-destructive" role="alert">
        No pudimos calcular la hora. Intenta de nuevo en un momento.
      </p>
    );
  }
  if (arrivals.data.length === 0) {
    return (
      <p className="text-sm">Ninguna ruta publicada pasa cerca de este punto. Prueba con otra calle de tu barrio.</p>
    );
  }
  return (
    <ul className="flex flex-col gap-2" aria-live="polite">
      {arrivals.data.map((arrival) => {
        const { headline, detail } = arrivalText(arrival, now);
        return (
          <li key={arrival.route_id} className="rounded-lg border bg-card px-4 py-3">
            <p className="font-semibold">{headline}</p>
            <p className="text-sm text-muted-foreground">{detail}</p>
          </li>
        );
      })}
    </ul>
  );
}

function ShareButton({ view }: { view: MapView }) {
  function share() {
    const url = `${window.location.origin}${window.location.pathname}${mapViewQuery(view)}`;
    const text = '¿Cuándo pasa el camión de basura por tu calle? Míralo en vivo:';
    if (typeof navigator.share === 'function') {
      navigator.share({ text, url }).catch(() => {});
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
  }

  return (
    <Button variant="outline" size="sm" onClick={share}>
      <IconShare2 aria-hidden={true} />
      Compartir
    </Button>
  );
}

interface RouteListProps {
  routes: PublicRouteDetail[] | null;
  trucks: PublicPosition[];
  onSelect: (routeId: string) => void;
}

function RouteList({ routes, trucks, onSelect }: RouteListProps) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => searchRoutes(routes ?? [], query), [routes, query]);
  const live = useMemo(() => new Set(trucks.map((truck) => truck.route_id)), [trucks]);

  if (routes === null) {
    return <p className="text-sm text-destructive">No pudimos cargar las rutas. Recarga la página en un momento.</p>;
  }
  if (routes.length === 0) {
    return <p className="text-sm text-muted-foreground">Todavía no hay rutas publicadas.</p>;
  }
  return (
    <>
      <div className="relative">
        <label htmlFor="route-search" className="sr-only">
          Buscar ruta o distrito
        </label>
        <IconSearch
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden={true}
        />
        <Input
          id="route-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ruta o distrito"
          className="h-11 pl-9"
        />
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ninguna ruta coincide con “{query.trim()}”.</p>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {visible.map((route) => (
            <li key={route.id}>
              <button
                type="button"
                onClick={() => onSelect(route.id)}
                className="flex w-full flex-col gap-0.5 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  {route.name}
                  {live.has(route.id) && (
                    <span className="rounded-full bg-primary/10 px-2 text-xs text-primary">en ruta</span>
                  )}
                </span>
                <span className="text-sm text-muted-foreground">
                  {route.municipality_name} · {scheduleSummary(route.schedules)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

interface RouteDetailProps {
  route: PublicRouteDetail | null;
  trucks: PublicPosition[];
  onBack: () => void;
}

function RouteHeader({ route, now }: { route: PublicRouteDetail | null; now: Date }) {
  if (!route) {
    return <p className="text-sm text-destructive">No encontramos esta ruta. Puede que ya no esté publicada.</p>;
  }
  const next = nextPickup(route.schedules, now);
  return (
    <div className="flex flex-col gap-1">
      <p className="text-base font-semibold">{route.name}</p>
      <p className="text-sm text-muted-foreground">
        {route.municipality_name} · ~{route.estimated_duration_minutes} min de recorrido
      </p>
      {next && <p className="text-sm font-medium">Próximo recojo: {next}</p>}
      <p className="text-sm text-muted-foreground">{scheduleSummary(route.schedules)}</p>
    </div>
  );
}

function StopList({ route }: { route: PublicRouteDetail }) {
  const stops = route.stops.toSorted((a, b) => a.sequence_order - b.sequence_order);
  if (stops.length === 0) {
    return null;
  }
  return (
    <details className="rounded-lg border bg-card px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium">Puntos de recojo ({stops.length})</summary>
      <ol className="mt-2 flex flex-col gap-1 text-sm">
        {stops.map((stop, index) => (
          <li key={stop.sequence_order} className="flex gap-3">
            <span className="w-6 text-end text-muted-foreground tabular-nums">{index + 1}</span>
            <span className="min-w-0 flex-1 truncate" title={stop.name}>
              {stop.name}
            </span>
            <span className="text-muted-foreground tabular-nums">+{stop.arrival_offset_minutes} min</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function RouteDetail({ route, trucks, onBack }: RouteDetailProps) {
  const now = useNow(CLOCK_INTERVAL_MS);

  return (
    <div className="flex flex-col gap-3">
      <Button variant="ghost" size="sm" className="-ml-2 self-start" onClick={onBack}>
        <IconArrowLeft aria-hidden={true} />
        Todas las rutas
      </Button>
      <RouteHeader route={route} now={now} />
      {trucks.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ningún camión recorre esta ruta ahora.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {trucks.map((truck) => (
            <li key={truck.truck_id} className="rounded-lg border bg-card px-4 py-3">
              <p className="text-sm font-medium">{truck.truck_name}</p>
              <p className="text-sm text-muted-foreground">
                {Math.round(truck.progress * 100)} % del recorrido · {age(truck.recorded_at, now)}
              </p>
              {isLate(truck) && (
                <p className="text-sm font-medium text-warning tabular-nums">{lateText(truck.minutes_behind)}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {route && <StopList route={route} />}
    </div>
  );
}
