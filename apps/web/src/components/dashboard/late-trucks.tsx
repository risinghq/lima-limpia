import type { PublicPosition, SilentTruck } from '@lima-garbage/api-types';
import { IconClockExclamation } from '@tabler/icons-react';

import { lateText, silentText } from '@/features/public-map/format';

/**
 * Trucks that are well behind the plan, worst first, then runs that sent no fix. Renders nothing
 * when every truck is on time and reporting.
 */
export function LateTrucks({
  trucks,
  silent,
  routeNames,
}: {
  trucks: PublicPosition[];
  silent: SilentTruck[];
  routeNames: ReadonlyMap<string, string>;
}) {
  if (trucks.length === 0 && silent.length === 0) {
    return null;
  }
  const worstFirst = trucks.toSorted((a, b) => b.minutes_behind - a.minutes_behind);

  return (
    <section className="overflow-hidden rounded-xl bg-card/90 shadow-overlay backdrop-blur">
      <header className="flex items-center gap-2 border-b px-4 py-3">
        <IconClockExclamation className="size-4 text-warning" aria-hidden="true" />
        <h2 className="text-sm font-medium">Retrasos</h2>
      </header>
      <ul className="max-h-40 divide-y overflow-y-auto">
        {worstFirst.map((truck) => (
          <li key={truck.truck_id} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">{routeNames.get(truck.route_id) ?? 'Ruta'}</p>
              <p className="truncate text-xs text-muted-foreground">{truck.truck_name}</p>
            </div>
            <span className="shrink-0 text-xs font-medium text-warning tabular-nums">
              {lateText(truck.minutes_behind)}
            </span>
          </li>
        ))}
        {silent.map((truck) => (
          <li key={truck.truck_id} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">{routeNames.get(truck.route_id) ?? 'Ruta'}</p>
              <p className="truncate text-xs text-muted-foreground">{truck.truck_name}</p>
            </div>
            <span className="shrink-0 text-xs font-medium text-warning tabular-nums">
              {silentText(truck.last_seen_at)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
