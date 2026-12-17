import { UserRound } from 'lucide-react';

import { EmptyState } from '@/components/common/empty-state';
import { AddDriverDialog } from '@/components/drivers/add-driver-dialog';
import { DriverActions } from '@/components/drivers/driver-actions';
import { Card, CardContent } from '@/components/ui/card';
import { getDrivers } from '@/features/drivers/actions';

export default async function DriversPage() {
  const drivers = await getDrivers();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Gestión de choferes</h1>
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground">Administra los choferes de la flota</p>
          <AddDriverDialog />
        </div>
      </div>

      <Card>
        <CardContent>
          <div className="space-y-4">
            {drivers.map((driver) => (
              <div key={driver.id} className="flex items-center justify-between rounded-lg bg-muted/30 p-3">
                <div className="flex-1">
                  <p className="font-medium">{driver.name}</p>
                  <p className="text-xs text-muted-foreground">{driver.email}</p>
                </div>
                <DriverActions driver={driver} />
              </div>
            ))}
            {drivers.length === 0 && (
              <EmptyState
                icon={UserRound}
                title="Aún no hay choferes"
                description="Registra a los choferes con «Añadir chofer» para asignarles camiones y rutas."
              />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export const runtime = 'edge';
