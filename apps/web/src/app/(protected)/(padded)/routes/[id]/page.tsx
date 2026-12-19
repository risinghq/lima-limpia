import { IconArrowLeft, IconRoute } from '@tabler/icons-react';
import Link from 'next/link';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorBoundary } from '@/components/common/error-boundary';
import { DepotForm } from '@/components/routes/depot-form';
import { DecideProposalButtons, ProposeRouteButton } from '@/components/routes/route-proposal-actions';
import { TrafficPlan } from '@/components/routes/traffic-plan';
import { ScorecardMapWrapper } from '@/components/scorecard/scorecard-map-wrapper';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getPublicRoute } from '@/features/public-map/server';
import { getRouteProposalPage, getRouteTraffic } from '@/features/route-proposals/actions';
import { formatDecision, formatDistance, formatDuration, formatSavings } from '@/features/route-proposals/format';

interface RoutePageProps {
  params: Promise<{ id: string }>;
}

export default async function RoutePage({ params }: RoutePageProps) {
  const { id } = await params;
  const [{ route, proposal }, published, traffic] = await Promise.all([
    getRouteProposalPage(id),
    getPublicRoute(id),
    getRouteTraffic(id),
  ]);
  const pending = proposal?.status === 'pending' ? proposal : null;
  const decision = proposal === null ? null : formatDecision(proposal);

  return (
    <div className="space-y-6">
      <Button asChild={true} variant="ghost" size="sm" className="-ms-3">
        <Link href="/routes">
          <IconArrowLeft aria-hidden={true} />
          Rutas
        </Link>
      </Button>

      <PageHeader
        title={route.name}
        description={
          pending === null
            ? 'Calcula el orden de puntos que recorre menos calles.'
            : `El nuevo orden recorre ${formatSavings(pending)}.`
        }
        actions={
          pending === null ? (
            <ProposeRouteButton routeId={route.id} />
          ) : (
            <DecideProposalButtons routeId={route.id} proposalId={pending.id} />
          )
        }
      />

      {pending === null ? (
        <div className="space-y-2">
          <div className="isolate h-[500px] w-full overflow-hidden rounded-lg border">
            {published === null ? (
              <EmptyState
                icon={IconRoute}
                title="Esta ruta no está publicada"
                description="Activa la ruta para verla en el mapa y calcular un orden más corto."
              />
            ) : (
              <ErrorBoundary
                fallback={
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    No se pudo cargar el mapa. Recarga la página.
                  </div>
                }
              >
                <ScorecardMapWrapper path={published.path} />
              </ErrorBoundary>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {decision === null
              ? 'Calcula un orden más corto. Lo revisas en el mapa antes de aplicarlo.'
              : `La última propuesta fue ${decision.toLowerCase()}. Calcula otra si cambiaron los puntos.`}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:order-last">
            <CardHeader>
              <CardTitle>Nuevo orden</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-1">
                {pending.stops
                  .filter((stop) => stop.proposed_order !== null)
                  .toSorted((a, b) => (a.proposed_order ?? 0) - (b.proposed_order ?? 0))
                  .map((stop, index) => (
                    <li key={stop.id} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm">
                      <span className="w-6 text-end text-muted-foreground tabular-nums">{index + 1}</span>
                      <span className="flex-1 truncate" title={stop.street_name ?? undefined}>
                        {stop.street_name ?? 'Punto sin nombre'}
                      </span>
                      {stop.proposed_arrival_offset_minutes !== null && (
                        <span className="text-muted-foreground tabular-nums">
                          +{Math.round(stop.proposed_arrival_offset_minutes)} min
                        </span>
                      )}
                    </li>
                  ))}
              </ol>
            </CardContent>
          </Card>

          <div className="space-y-2 lg:col-span-2">
            <div className="isolate h-[500px] w-full overflow-hidden rounded-lg border">
              <ErrorBoundary
                fallback={
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    No se pudo cargar el mapa. Recarga la página.
                  </div>
                }
              >
                <ScorecardMapWrapper path={pending.proposed_path} previous={pending.current_path} />
              </ErrorBoundary>
            </div>
            <p className="text-sm text-muted-foreground">
              Ahora: {formatDistance(pending.current_distance_m)} en {formatDuration(pending.current_duration_s)}.
              Propuesto: {formatDistance(pending.proposed_distance_m)} en {formatDuration(pending.proposed_duration_s)}.
              La línea punteada es el orden actual.
            </p>
          </div>
        </div>
      )}

      {traffic !== null && <TrafficPlan traffic={traffic} />}

      {pending === null && (
        <Card>
          <CardHeader>
            <CardTitle>Punto final</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              El camión termina aquí, por ejemplo en la estación de transferencia. Déjalo vacío si la ruta no termina en
              un punto fijo.
            </p>
            <DepotForm routeId={route.id} depotLat={route.depot_lat} depotLng={route.depot_lng} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export const runtime = 'edge';
