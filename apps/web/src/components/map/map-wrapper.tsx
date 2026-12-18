'use client';

import type { PublicRouteDetail, TruckWithDetails } from '@lima-garbage/api-types';
import dynamic from 'next/dynamic';

interface MapWrapperProps {
  trucks: TruckWithDetails[];
  routes: PublicRouteDetail[];
}

const LiveMap = dynamic(() => import('@/components/map/live-map').then((m) => m.LiveMap), {
  ssr: false,
  loading: () => (
    <output className="flex h-full items-center justify-center bg-secondary text-sm text-muted-foreground">
      Cargando mapa…
    </output>
  ),
});

export function MapWrapper({ trucks, routes }: MapWrapperProps) {
  return <LiveMap trucks={trucks} routes={routes} />;
}
