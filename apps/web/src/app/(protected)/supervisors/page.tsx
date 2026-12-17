import { ShieldCheck } from 'lucide-react';

import { EmptyState } from '@/components/common/empty-state';
import { AddSupervisorDialog } from '@/components/supervisors/add-supervisor-dialog';
import { SupervisorActions } from '@/components/supervisors/supervisor-actions';
import { Card, CardContent } from '@/components/ui/card';
import { getSupervisors } from '@/features/supervisors/actions';

export default async function SupervisorsPage() {
  const supervisors = await getSupervisors();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Gestión de supervisores</h1>
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground">Administra los supervisores del sistema</p>
          <AddSupervisorDialog />
        </div>
      </div>

      <Card>
        <CardContent>
          <div className="space-y-4">
            {supervisors.map((supervisor) => (
              <div key={supervisor.id} className="flex items-center justify-between rounded-lg bg-muted/30 p-3">
                <div className="flex-1">
                  <p className="font-medium">{supervisor.name}</p>
                  <p className="text-xs text-muted-foreground">{supervisor.email}</p>
                </div>
                <SupervisorActions supervisor={supervisor} />
              </div>
            ))}
            {supervisors.length === 0 && (
              <EmptyState
                icon={ShieldCheck}
                title="Aún no hay supervisores"
                description="Registra a los supervisores con «Añadir supervisor» para que gestionen la flota."
              />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export const runtime = 'edge';
