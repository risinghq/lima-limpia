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
import {
  type Direction,
  districtSentence,
  formatDays,
  nextOrder,
  type OrderKey,
  parseOrder,
  sortDistricts,
} from '@/features/metropolitan/district-order';
import { formatCoverage, formatWindow } from '@/features/scorecard/format';
import { parseSpan, type Span, spanWindow } from '@/features/scorecard/window';

type SearchParams = Promise<{ dias?: string | string[]; orden?: string | string[]; dir?: string | string[] }>;
type Order = { key: OrderKey; direction: Direction } | null;

export default async function MetropolitanPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const span = parseSpan(params.dias);
  const order = parseOrder(params.orden, params.dir);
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
      <DistrictTable districts={sortDistricts(scorecard.districts, order)} order={order} span={span} />
      <CityMap hotspots={scorecard.hotspots} trucks={trucks} />
    </div>
  );
}

function DistrictTable({ districts, order, span }: { districts: DistrictScore[]; order: Order; span: Span }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Por distrito</CardTitle>
        <p className="text-sm text-muted-foreground">
          Primero los que menos recorridos atendieron. Toca un título para ordenar por esa columna.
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
              <SortHead
                label="Reportes abiertos"
                column="reportes"
                order={order}
                span={span}
                className="hidden sm:table-cell"
              />
              <SortHead
                label="Días en resolver"
                column="dias"
                order={order}
                span={span}
                className="hidden sm:table-cell"
              />
              <SortHead
                label="Llegan a tiempo"
                column="puntualidad"
                order={order}
                span={span}
                className="hidden sm:table-cell"
              />
              <SortHead label="Cobertura media" column="cobertura" order={order} span={span} />
              <SortHead label="Paraderos sin atender" column="sin-atender" order={order} span={span} />
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {districts.map((district) => (
              <TableRow key={district.id}>
                <TableCell className="font-medium">
                  {district.name}
                  <p className="text-sm font-normal text-muted-foreground sm:hidden">{districtSentence(district)}</p>
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">{district.routes}</TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {district.completed_runs} de {district.planned_runs}
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">{district.served_runs}</TableCell>
                <TableCell className="hidden text-right sm:table-cell">{district.open_reports}</TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {formatDays(district.median_days_to_resolve)}
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {formatCoverage(district.on_time_share)}
                </TableCell>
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

const ARROWS = { asc: ' ↑', desc: ' ↓' } as const;
const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

function SortHead({
  label,
  column,
  order,
  span,
  className = '',
}: {
  label: string;
  column: OrderKey;
  order: Order;
  span: Span;
  className?: string;
}) {
  const next = nextOrder(order, column);
  const active = order?.key === column;
  const direction = active ? order.direction : null;
  const arrow = direction === null ? '' : ARROWS[direction];
  const ariaSort = direction === null ? undefined : ARIA_SORT[direction];
  return (
    <TableHead className={`text-right ${className}`} aria-sort={ariaSort}>
      <Link
        href={`/metropolitan?dias=${span}&orden=${next.key}&dir=${next.direction}`}
        className="hover:text-foreground"
      >
        {label}
        {arrow}
      </Link>
    </TableHead>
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
