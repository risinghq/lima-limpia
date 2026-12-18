import type { Hotspot, RouteScore } from '@lima-garbage/api-types';
import { IconClipboardCheck, IconMapPinOff } from '@tabler/icons-react';
import Link from 'next/link';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorBoundary } from '@/components/common/error-boundary';
import { ScorecardMapWrapper } from '@/components/scorecard/scorecard-map-wrapper';
import { SpanLinks } from '@/components/scorecard/span-links';
import { Totals } from '@/components/scorecard/totals';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getScorecard } from '@/features/scorecard/actions';
import { formatCoverage, formatIssueType, formatMinutesLate, formatWindow } from '@/features/scorecard/format';
import { parseSpan, spanWindow, type Span } from '@/features/scorecard/window';

type SearchParams = Promise<{ dias?: string | string[] }>;

export default async function ScorecardPage({ searchParams }: { searchParams: SearchParams }) {
  const span = parseSpan((await searchParams).dias);
  const scorecard = await getScorecard(spanWindow(span));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cumplimiento"
        description={`Recorridos y paraderos atendidos ${formatWindow(scorecard.from, scorecard.to)}`}
        actions={<SpanLinks href="/scorecard" current={span} />}
      />

      {scorecard.totals.planned_runs === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={IconClipboardCheck}
              title="No hubo recorridos programados en este periodo"
              description="Asigna rutas a los camiones para medir su cumplimiento, o elige un periodo más largo."
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <Totals totals={scorecard.totals} />
          <RouteTable routes={scorecard.routes} span={span} />
          <Hotspots hotspots={scorecard.hotspots} />
        </>
      )}
    </div>
  );
}

function RouteTable({ routes, span }: { routes: RouteScore[]; span: Span }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Rutas</CardTitle>
        <p className="text-sm text-muted-foreground">
          Primero las que menos recorridos atendieron. Un recorrido atendido cubrió al menos el 90% de la ruta.
        </p>
      </CardHeader>
      <CardContent>
        <Table className="[&_td]:whitespace-normal sm:[&_td]:whitespace-nowrap [&_th]:whitespace-normal sm:[&_th]:whitespace-nowrap">
          <TableHeader>
            <TableRow>
              <TableHead>Ruta</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Recorridos</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Atendidos</TableHead>
              <TableHead className="text-right">Cobertura media</TableHead>
              <TableHead className="text-right">Paraderos sin atender</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Retraso mediano</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {routes.map((route) => (
              <TableRow key={route.route_id}>
                <TableCell className="font-medium">
                  <Link
                    href={`/scorecard/${route.route_id}?dias=${span}`}
                    className="inline-flex min-h-6 items-center hover:underline"
                  >
                    {route.name}
                  </Link>
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {route.completed_runs} de {route.planned_runs}
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">{route.served_runs}</TableCell>
                <TableCell className="text-right">{formatCoverage(route.mean_coverage)}</TableCell>
                <TableCell className="text-right">{route.missed_stops}</TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {formatMinutesLate(route.median_minutes_late)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function Hotspots({ hotspots }: { hotspots: Hotspot[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Puntos críticos</CardTitle>
        <p className="text-sm text-muted-foreground">Donde los vecinos reportaron más problemas en el periodo</p>
      </CardHeader>
      <CardContent>
        {hotspots.length === 0 ? (
          <EmptyState
            icon={IconMapPinOff}
            title="Sin reportes en este periodo"
            description="Los reportes de los vecinos aparecerán aquí agrupados por zona."
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="isolate h-[400px] w-full overflow-hidden rounded-lg border lg:col-span-2">
              <ErrorBoundary
                fallback={
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    No se pudo cargar el mapa. Recarga la página.
                  </div>
                }
              >
                <ScorecardMapWrapper hotspots={hotspots} />
              </ErrorBoundary>
            </div>
            <ol className="space-y-2">
              {hotspots.map((spot) => (
                <li
                  key={`${spot.lat},${spot.lng}`}
                  className="flex items-center justify-between rounded-lg bg-muted/30 p-3 text-sm"
                >
                  <span>{formatIssueType(spot.top_type)}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {spot.reports} {spot.reports === 1 ? 'reporte' : 'reportes'}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export const runtime = 'edge';
