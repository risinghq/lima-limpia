import { Suspense } from 'react';

import { ErrorBoundary } from '@/components/common/error-boundary';
import { DashboardSkeleton } from '@/components/common/loading-skeleton';
import { DashboardStats } from '@/components/dashboard/dashboard-stats';
import { RecentIssues } from '@/components/dashboard/recent-issues';
import { MapWrapper } from '@/components/map/map-wrapper';
import { PageHeader } from '@/components/shared/page-header';
import { getDashboardData } from '@/features/dashboard/actions';

async function DashboardContent() {
  const data = await getDashboardData();

  return (
    <>
      <DashboardStats
        trucks={data.trucks.length}
        activeRoutes={data.activeRoutesCount}
        openIssues={data.openIssuesCount}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="isolate h-[420px] w-full overflow-hidden rounded-lg shadow-raised lg:col-span-2 lg:h-[520px]">
          <ErrorBoundary
            fallback={
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No se pudo cargar el mapa. Recarga la página.
              </div>
            }
          >
            <MapWrapper trucks={data.trucks} />
          </ErrorBoundary>
        </div>
        <div className="h-[420px] lg:h-[520px]">
          <RecentIssues issues={data.recentIssues} />
        </div>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Inicio" description="Estado de la flota y las incidencias abiertas" />

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

export const runtime = 'edge';
