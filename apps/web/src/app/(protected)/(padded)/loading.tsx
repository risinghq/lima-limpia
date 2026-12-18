import { Skeleton } from '@/components/ui/skeleton';

const rowKeys = ['row-1', 'row-2', 'row-3', 'row-4', 'row-5'];

export default function ProtectedLoading() {
  return (
    <div className="space-y-6" aria-busy={true} aria-label="Cargando">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-8 w-32" />
      </div>
      <div className="space-y-3 rounded-lg border p-4">
        {rowKeys.map((key) => (
          <Skeleton key={key} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
