import { Suspense } from 'react';

import { ErrorBoundary } from '@/components/common/error-boundary';
import { DashboardStats } from '@/components/dashboard/dashboard-stats';
import { RecentIssues } from '@/components/dashboard/recent-issues';
import { MapWrapper } from '@/components/map/map-wrapper';
import { getDashboardData } from '@/features/dashboard/actions';
import { getPublicRoutes } from '@/features/public-map/server';

async function DashboardContent() {
  const [data, routes] = await Promise.all([getDashboardData(), getPublicRoutes()]);

  return (
    <>
      <ErrorBoundary
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No se pudo cargar el mapa. Recarga la página.
          </div>
        }
      >
        <MapWrapper trucks={data.trucks} routes={routes ?? []} />
      </ErrorBoundary>
      <div className="pointer-events-none absolute inset-3 flex flex-col gap-3 lg:w-[22rem]">
        <div className="pointer-events-auto">
          <DashboardStats
            trucks={data.trucks.length}
            activeRoutes={data.activeRoutesCount}
            openIssues={data.openIssuesCount}
          />
        </div>
        <div className="pointer-events-auto mt-auto flex max-h-[34dvh] min-h-0 flex-col lg:mt-0 lg:max-h-none">
          <RecentIssues issues={data.recentIssues} />
        </div>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className="relative isolate h-[calc(100dvh-3rem)] w-full overflow-hidden lg:h-dvh">
      <h1 className="sr-only">Inicio</h1>
      <Suspense
        fallback={
          <output className="flex h-full items-center justify-center bg-secondary text-sm text-muted-foreground">
            Cargando…
          </output>
        }
      >
        <DashboardContent />
      </Suspense>
    </div>
  );
}

export const runtime = 'edge';
