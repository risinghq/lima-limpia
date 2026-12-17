'use client';

import dynamic from 'next/dynamic';

import type { ScorecardMapProps } from '@/components/scorecard/scorecard-map';

const ScorecardMap = dynamic(() => import('@/components/scorecard/scorecard-map').then((m) => m.ScorecardMap), {
  ssr: false,
  loading: () => (
    <output className="flex h-full items-center justify-center bg-secondary text-sm text-muted-foreground">
      Cargando mapa…
    </output>
  ),
});

export function ScorecardMapWrapper(props: ScorecardMapProps) {
  return <ScorecardMap {...props} />;
}
