import type { RouteWithDetails } from '@lima-garbage/api-types';
import { IconMapPin } from '@tabler/icons-react';
import Link from 'next/link';

import { EmptyState } from '@/components/common/empty-state';
import { EmptyPanel, ListPanel, ListRowContent } from '@/components/shared/list-panel';
import { PageHeader } from '@/components/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getRoutes } from '@/features/routes/actions';

const routeStatusLabels: Record<RouteWithDetails['status'], string> = {
  active: 'Activa',
  inactive: 'Inactiva',
  draft: 'Borrador',
};

export default async function RoutesPage() {
  const routes = await getRoutes();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rutas"
        description="Administra las rutas de recolección y sus puntos de recorrido"
        actions={
          <Button asChild>
            <Link href="/routes/plan">Planificar ruta</Link>
          </Button>
        }
      />

      {routes.length === 0 ? (
        <EmptyPanel>
          <EmptyState
            icon={IconMapPin}
            title="Aún no hay rutas"
            description="Dibuja la primera en el mapa con «Planificar ruta»."
          />
        </EmptyPanel>
      ) : (
        <ListPanel>
          {routes.map((route) => (
            <li key={route.id}>
              <Link
                href={`/routes/${route.id}`}
                className="flex min-h-14 items-center justify-between gap-4 px-4 py-2.5 transition-colors hover:bg-muted/60"
              >
                <ListRowContent
                  title={route.name}
                  subtitle={route.description}
                  trailing={
                    <Badge variant={route.status === 'active' ? 'default' : 'secondary'}>
                      {routeStatusLabels[route.status]}
                    </Badge>
                  }
                />
              </Link>
            </li>
          ))}
        </ListPanel>
      )}
    </div>
  );
}

export const runtime = 'edge';
