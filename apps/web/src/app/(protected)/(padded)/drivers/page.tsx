import { IconUser } from '@tabler/icons-react';

import { EmptyState } from '@/components/common/empty-state';
import { AddDriverDialog } from '@/components/drivers/add-driver-dialog';
import { DriverActions } from '@/components/drivers/driver-actions';
import { EmptyPanel, ListPanel, ListRow } from '@/components/shared/list-panel';
import { PageHeader } from '@/components/shared/page-header';
import { getDrivers } from '@/features/drivers/actions';

export default async function DriversPage() {
  const drivers = await getDrivers();

  return (
    <div className="space-y-6">
      <PageHeader title="Choferes" description="Administra los choferes de la flota" actions={<AddDriverDialog />} />

      {drivers.length === 0 ? (
        <EmptyPanel>
          <EmptyState
            icon={IconUser}
            title="Aún no hay choferes"
            description="Registra a los choferes con «Añadir chofer» para asignarles camiones y rutas."
          />
        </EmptyPanel>
      ) : (
        <ListPanel>
          {drivers.map((driver) => (
            <ListRow
              key={driver.id}
              title={driver.name}
              subtitle={driver.email}
              trailing={<DriverActions driver={driver} />}
            />
          ))}
        </ListPanel>
      )}
    </div>
  );
}

export const runtime = 'edge';
