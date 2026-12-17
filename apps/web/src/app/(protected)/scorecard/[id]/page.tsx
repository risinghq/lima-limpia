import { ArrowLeft, Route } from 'lucide-react';
import Link from 'next/link';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorBoundary } from '@/components/common/error-boundary';
import { ScorecardMapWrapper } from '@/components/scorecard/scorecard-map-wrapper';
import { SpanLinks } from '@/components/scorecard/span-links';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getRouteRuns } from '@/features/scorecard/actions';
import { formatCoverage, formatShortDay, formatWindow } from '@/features/scorecard/format';
import { parseSpan, spanWindow } from '@/features/scorecard/window';

interface RouteScorecardPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dias?: string | string[]; recorrido?: string | string[] }>;
}

export default async function RouteScorecardPage({ params, searchParams }: RouteScorecardPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const span = parseSpan(query.dias);
  const route = await getRouteRuns(id, spanWindow(span));
  // The API lists runs newest first, so the default is the latest run.
  const selected = route.runs.find((run) => run.assignment_id === query.recorrido) ?? route.runs[0];

  return (
    <div className="space-y-6">
      <Button asChild={true} variant="ghost" size="sm" className="-ms-3">
        <Link href={`/scorecard?dias=${span}`}>
          <ArrowLeft aria-hidden={true} />
          Cumplimiento
        </Link>
      </Button>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{route.name}</h1>
          <p className="text-muted-foreground">Recorridos {formatWindow(route.from, route.to)}</p>
        </div>
        <SpanLinks href={`/scorecard/${id}`} current={span} />
      </div>

      {selected === undefined ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={Route}
              title="Esta ruta no tuvo recorridos en este periodo"
              description="Elige un periodo más largo o revisa las asignaciones de la ruta."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:order-last">
            <CardHeader>
              <CardTitle>Recorridos</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-1">
                {route.runs.map((run) => {
                  const current = run.assignment_id === selected.assignment_id;
                  return (
                    <li key={run.assignment_id}>
                      <Link
                        href={`/scorecard/${id}?dias=${span}&recorrido=${run.assignment_id}`}
                        aria-current={current ? 'page' : undefined}
                        className="flex items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-medium"
                      >
                        <span>{formatShortDay(run.date)}</span>
                        <span className="tabular-nums">{formatCoverage(run.coverage)}</span>
                      </Link>
                    </li>
                  );
                })}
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
                <ScorecardMapWrapper path={route.path} missed={selected.missed_path} />
              </ErrorBoundary>
            </div>
            <p className="text-sm text-muted-foreground">
              {formatShortDay(selected.date)}: cubrió el {formatCoverage(selected.coverage)} de la ruta. En rojo, los
              tramos que no recorrió.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export const runtime = 'edge';
