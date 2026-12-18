import { ApiStatusMonitor } from '@/components/common/api-status-monitor';
import { DashboardSidebar } from '@/components/dashboard/dashboard-sidebar';
import { getAuth, requireUser } from '@/features/auth/lib';
import { getDistricts } from '@/features/metropolitan/actions';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  const [auth, districts] = await Promise.all([getAuth(), getDistricts()]);

  return (
    <>
      <ApiStatusMonitor />
      <div className="min-h-screen bg-background">
        <DashboardSidebar user={user} memberRoles={auth?.roles ?? []} showDistricts={districts.length > 0} />
        <div className="lg:pl-56">
          <main className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </>
  );
}
