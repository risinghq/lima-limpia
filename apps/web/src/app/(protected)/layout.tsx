import { ApiStatusMonitor } from '@/components/common/api-status-monitor';
import { DashboardSidebar } from '@/components/dashboard/dashboard-sidebar';
import { getAuth, requireUser } from '@/features/auth/lib';
import { getDistricts } from '@/features/metropolitan/actions';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  // The districts call is already in flight when the session resolves, so the layout pays one round trip.
  const [user, auth, districts] = await Promise.all([requireUser(), getAuth(), getDistricts()]);

  return (
    <>
      <ApiStatusMonitor />
      <div className="min-h-screen bg-background">
        <DashboardSidebar user={user} memberRoles={auth?.roles ?? []} showDistricts={districts.length > 0} />
        <div className="lg:pl-56">
          <main>{children}</main>
        </div>
      </div>
    </>
  );
}
