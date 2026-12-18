import { IconTruck } from '@tabler/icons-react';

import { EmptyState } from '@/components/common/empty-state';
import { EmptyPanel, ListPanel, ListRow } from '@/components/shared/list-panel';
import { PageHeader } from '@/components/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { getTrucks } from '@/features/trucks/actions';

export default async function TrucksPage() {
  const trucks = await getTrucks();

  return (
    <div className="space-y-6">
      <PageHeader title="Vehículos" description="Administra la flota de vehículos y sus conductores asignados" />

      {trucks.length === 0 ? (
        <EmptyPanel>
          <EmptyState
            icon={IconTruck}
            title="Aún no hay vehículos"
            description="Los camiones de la flota aparecerán aquí cuando se registren."
          />
        </EmptyPanel>
      ) : (
        <ListPanel>
          {trucks.map((truck) => (
            <ListRow
              key={truck.id}
              title={truck.name}
              subtitle={truck.license_plate}
              trailing={
                <Badge variant={truck.is_active ? 'default' : 'secondary'}>
                  {truck.is_active ? 'Activo' : 'Inactivo'}
                </Badge>
              }
            />
          ))}
        </ListPanel>
      )}
    </div>
  );
}

export const runtime = 'edge';
