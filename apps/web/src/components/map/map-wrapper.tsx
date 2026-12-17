'use client';

import dynamic from 'next/dynamic';

import type { Truck } from '@/lib/api-contract';

interface MapWrapperProps {
  trucks: Truck[];
}

const LiveMap = dynamic(() => import('@/components/map/live-map').then((m) => m.LiveMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-secondary">
      <p>Cargando mapa...</p>
    </div>
  ),
});

export function MapWrapper({ trucks }: MapWrapperProps) {
  return <LiveMap trucks={trucks} />;
}
