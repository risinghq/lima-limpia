'use client';

import dynamic from 'next/dynamic';

import type { Truck } from '@/lib/api-contract';

interface MapWrapperProps {
  trucks: Truck[];
}

const LiveMap = dynamic(() => import('@/components/map/live-map').then((m) => m.LiveMap), {
  ssr: false,
  loading: () => (
    <output className="flex h-full items-center justify-center bg-secondary text-sm text-muted-foreground">
      Cargando mapa…
    </output>
  ),
});

export function MapWrapper({ trucks }: MapWrapperProps) {
  return <LiveMap trucks={trucks} />;
}
