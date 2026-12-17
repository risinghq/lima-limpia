import type { Hotspot, RouteScore, Scorecard } from '@lima-garbage/api-types';
import { CalendarCheck, CircleCheck, ClipboardCheck, MapPinOff, Percent } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorBoundary } from '@/components/common/error-boundary';
import { ScorecardMapWrapper } from '@/components/scorecard/scorecard-map-wrapper';
import { SpanLinks } from '@/components/scorecard/span-links';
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Cumplimiento</h1>
          <p className="text-muted-foreground">
            Recorridos y paraderos atendidos {formatWindow(scorecard.from, scorecard.to)}
          </p>
        </div>
        <SpanLinks href="/scorecard" current={span} />
      </div>

      {scorecard.totals.planned_runs === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={ClipboardCheck}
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

function Totals({ totals }: { totals: Scorecard['totals'] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        icon={CalendarCheck}
        title="Recorridos completados"
        value={`${totals.completed_runs} de ${totals.planned_runs}`}
      />
      <Stat icon={CircleCheck} title="Recorridos atendidos" value={String(totals.served_runs)} />
      <Stat icon={Percent} title="Cobertura media" value={formatCoverage(totals.mean_coverage)} />
      <Stat icon={MapPinOff} title="Paraderos sin atender" value={String(totals.missed_stops)} />
    </div>
  );
}

function Stat({ icon: Icon, title, value }: { icon: LucideIcon; title: string; value: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden={true} />
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

function RouteTable({ routes, span }: { routes: RouteScore[]; span: Span }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Rutas</CardTitle>
        <p className="text-sm text-muted-foreground">
          Primero las que menos recorridos atendieron. Un recorrido atendido cubrió al menos el 90&nbsp;% de la ruta.
        </p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ruta</TableHead>
              <TableHead className="text-right">Recorridos</TableHead>
              <TableHead className="text-right">Atendidos</TableHead>
              <TableHead className="text-right">Cobertura media</TableHead>
              <TableHead className="text-right">Paraderos sin atender</TableHead>
              <TableHead className="text-right">Retraso mediano</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {routes.map((route) => (
              <TableRow key={route.route_id}>
                <TableCell className="font-medium">
                  <Link href={`/scorecard/${route.route_id}?dias=${span}`} className="hover:underline">
                    {route.name}
                  </Link>
                </TableCell>
                <TableCell className="text-right">
                  {route.completed_runs} de {route.planned_runs}
                </TableCell>
                <TableCell className="text-right">{route.served_runs}</TableCell>
                <TableCell className="text-right">{formatCoverage(route.mean_coverage)}</TableCell>
                <TableCell className="text-right">{route.missed_stops}</TableCell>
                <TableCell className="text-right">{formatMinutesLate(route.median_minutes_late)}</TableCell>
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
            icon={MapPinOff}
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
