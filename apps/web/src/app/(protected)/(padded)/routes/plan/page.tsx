import { RoutePlanner } from '@/components/routes/route-planner';
import { PageHeader } from '@/components/shared/page-header';
import { requireProtectedRole } from '@/features/auth/lib';
import { api } from '@/lib/api';

const SUGGESTION_LIMIT = 12;

export default async function PlanRoutePage() {
  await requireProtectedRole();
  const areas = await api.admin.getUncoveredAreas(SUGGESTION_LIMIT);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planificar ruta"
        description="Marca el inicio y las paradas en el mapa. Los círculos son zonas con vecinos que ninguna ruta atiende."
      />
      <RoutePlanner areas={areas} />
    </div>
  );
}
