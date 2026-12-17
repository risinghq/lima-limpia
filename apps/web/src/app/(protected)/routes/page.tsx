import type { RouteWithDetails } from '@lima-garbage/api-types';
import { MapPinned } from 'lucide-react';
import Link from 'next/link';

import { EmptyState } from '@/components/common/empty-state';
import { AddRouteDialog } from '@/components/routes/add-route-dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
      <div>
        <h1 className="text-3xl font-bold">Gestión de rutas</h1>
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground">Administra las rutas de recolección y sus puntos de recorrido</p>
          <AddRouteDialog />
        </div>
      </div>

      <Card>
        <CardContent>
          <div className="space-y-4">
            {routes.map((route) => (
              <Link
                key={route.id}
                href={`/routes/${route.id}`}
                className="flex items-center justify-between rounded-lg bg-muted/30 p-3 transition-colors hover:bg-muted"
              >
                <div>
                  <p className="font-medium">{route.name}</p>
                  <p className="text-xs text-muted-foreground">{route.description}</p>
                </div>
                <Badge variant={route.status === 'active' ? 'default' : 'secondary'}>
                  {routeStatusLabels[route.status]}
                </Badge>
              </Link>
            ))}
            {routes.length === 0 && (
              <EmptyState
                icon={MapPinned}
                title="Aún no hay rutas"
                description="Crea una ruta con «Añadir ruta» con sus puntos de recorrido."
              />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export const runtime = 'edge';
