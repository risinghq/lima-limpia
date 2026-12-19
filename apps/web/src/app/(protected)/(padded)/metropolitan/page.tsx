import type { DistrictScore, Hotspot, TruckWithDetails } from '@lima-garbage/api-types';
import { IconClipboardCheck } from '@tabler/icons-react';
import Link from 'next/link';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorBoundary } from '@/components/common/error-boundary';
import { ScorecardMapWrapper } from '@/components/scorecard/scorecard-map-wrapper';
import { SpanLinks } from '@/components/scorecard/span-links';
import { Totals } from '@/components/scorecard/totals';
import { PageHeader } from '@/components/shared/page-header';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getMetropolitanScorecard, getMetropolitanTrucks } from '@/features/metropolitan/actions';
import { formatCoverage, formatWindow } from '@/features/scorecard/format';
import { parseSpan, spanWindow } from '@/features/scorecard/window';

type SearchParams = Promise<{ dias?: string | string[] }>;

export default async function MetropolitanPage({ searchParams }: { searchParams: SearchParams }) {
  const span = parseSpan((await searchParams).dias);
  const [scorecard, trucks] = await Promise.all([getMetropolitanScorecard(spanWindow(span)), getMetropolitanTrucks()]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Distritos"
        description={`Cumplimiento de los distritos ${formatWindow(scorecard.from, scorecard.to)}`}
        actions={
          <>
            <Link href="/metropolitan/cobertura" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              Cobertura de calles
            </Link>
            <SpanLinks href="/metropolitan" current={span} />
          </>
        }
      />

      {scorecard.totals.planned_runs === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={IconClipboardCheck}
              title="Ningún distrito programó recorridos en este periodo"
              description="Elige un periodo más largo o pide a los distritos que asignen sus rutas."
            />
          </CardContent>
        </Card>
      ) : (
        <Totals totals={scorecard.totals} />
      )}
      <DistrictTable districts={scorecard.districts} />
      <CityMap hotspots={scorecard.hotspots} trucks={trucks} />
    </div>
  );
}

function DistrictTable({ districts }: { districts: DistrictScore[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Por distrito</CardTitle>
        <p className="text-sm text-muted-foreground">
          Primero los que menos recorridos atendieron. Los distritos sin recorridos van al final.
        </p>
      </CardHeader>
      <CardContent>
        <Table className="[&_td]:whitespace-normal sm:[&_td]:whitespace-nowrap [&_th]:whitespace-normal sm:[&_th]:whitespace-nowrap">
          <TableHeader>
            <TableRow>
              <TableHead>Distrito</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Rutas</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Recorridos</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Atendidos</TableHead>
              <TableHead className="text-right">Cobertura media</TableHead>
              <TableHead className="text-right">Paraderos sin atender</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {districts.map((district) => (
              <TableRow key={district.id}>
                <TableCell className="font-medium">{district.name}</TableCell>
                <TableCell className="hidden text-right sm:table-cell">{district.routes}</TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {district.completed_runs} de {district.planned_runs}
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">{district.served_runs}</TableCell>
                <TableCell className="text-right">{formatCoverage(district.mean_coverage)}</TableCell>
                <TableCell className="text-right">{district.missed_stops}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function CityMap({ hotspots, trucks }: { hotspots: Hotspot[]; trucks: TruckWithDetails[] }) {
  const positions = trucks.flatMap((truck) =>
    typeof truck.lat === 'number' && typeof truck.lng === 'number' ? [{ lat: truck.lat, lng: truck.lng }] : [],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mapa de la ciudad</CardTitle>
        <p className="text-sm text-muted-foreground">
          {positions.length} {positions.length === 1 ? 'camión' : 'camiones'} con ubicación y los puntos donde los
          vecinos reportaron más problemas
        </p>
      </CardHeader>
      <CardContent>
        <div className="isolate h-[480px] w-full overflow-hidden rounded-lg border">
          <ErrorBoundary
            fallback={
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No se pudo cargar el mapa. Recarga la página.
              </div>
            }
          >
            <ScorecardMapWrapper hotspots={hotspots} trucks={positions} />
          </ErrorBoundary>
        </div>
      </CardContent>
    </Card>
  );
}

export const runtime = 'edge';
