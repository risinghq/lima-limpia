import { redirect } from 'next/navigation';

import { AddUserButton } from '@/components/dashboard/add-user-button';
import { PageHeader } from '@/components/shared/page-header';
import { getUserRoles, requireUser } from '@/features/auth/lib';
import { hasAnyRole, ROLES, SETTINGS_ROLES } from '@/features/auth/roles';

const roleDescriptions: { role: string; label: string; description: string }[] = [
  {
    role: ROLES.OWNER,
    label: 'Propietario',
    description: 'Controla la organización, los usuarios y toda la operación.',
  },
  { role: ROLES.ADMIN, label: 'Administrador', description: 'Gestiona usuarios, rutas, flota y configuración.' },
  { role: ROLES.SUPERVISOR, label: 'Supervisor', description: 'Supervisa rutas, incidencias y cumplimiento.' },
  { role: ROLES.DRIVER, label: 'Chofer', description: 'Recorre su ruta y reporta desde la app móvil.' },
  { role: ROLES.CITIZEN, label: 'Ciudadano', description: 'Reporta incidencias y sigue el camión en la app móvil.' },
];

export default async function SettingsPage() {
  const user = await requireUser();
  const userRoles = await getUserRoles();

  if (!hasAnyRole(userRoles, SETTINGS_ROLES)) {
    redirect('/dashboard');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuración"
        description="Tu cuenta, los roles del sistema y el alta de usuarios"
        actions={<AddUserButton />}
      />

      <section aria-labelledby="account-heading" className="space-y-2">
        <h2 id="account-heading" className="text-sm font-medium">
          Tu cuenta
        </h2>
        <dl className="divide-y rounded-lg bg-card text-sm shadow-raised">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-muted-foreground">Nombre</dt>
            <dd className="truncate font-medium">{user.name}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-muted-foreground">Correo</dt>
            <dd className="truncate font-medium">{user.email}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="roles-heading" className="space-y-2">
        <h2 id="roles-heading" className="text-sm font-medium">
          Roles del sistema
        </h2>
        <ul className="divide-y rounded-lg bg-card shadow-raised">
          {roleDescriptions.map(({ role, label, description }) => (
            <li key={role} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-[13px] text-muted-foreground">{description}</p>
              </div>
              {userRoles.includes(role) ? (
                <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  Tu rol
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export const runtime = 'edge';
