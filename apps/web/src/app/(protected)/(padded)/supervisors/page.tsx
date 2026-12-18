import { IconShieldCheck } from '@tabler/icons-react';

import { EmptyState } from '@/components/common/empty-state';
import { EmptyPanel, ListPanel, ListRow } from '@/components/shared/list-panel';
import { PageHeader } from '@/components/shared/page-header';
import { AddSupervisorDialog } from '@/components/supervisors/add-supervisor-dialog';
import { SupervisorActions } from '@/components/supervisors/supervisor-actions';
import { getSupervisors } from '@/features/supervisors/actions';

export default async function SupervisorsPage() {
  const supervisors = await getSupervisors();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supervisores"
        description="Administra los supervisores del sistema"
        actions={<AddSupervisorDialog />}
      />

      {supervisors.length === 0 ? (
        <EmptyPanel>
          <EmptyState
            icon={IconShieldCheck}
            title="Aún no hay supervisores"
            description="Registra a los supervisores con «Añadir supervisor» para que gestionen la flota."
          />
        </EmptyPanel>
      ) : (
        <ListPanel>
          {supervisors.map((supervisor) => (
            <ListRow
              key={supervisor.id}
              title={supervisor.name}
              subtitle={supervisor.email}
              trailing={<SupervisorActions supervisor={supervisor} />}
            />
          ))}
        </ListPanel>
      )}
    </div>
  );
}

export const runtime = 'edge';
