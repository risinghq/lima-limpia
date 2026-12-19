import type { PublicPosition } from '@lima-garbage/api-types';
import { IconClockExclamation } from '@tabler/icons-react';

import { lateText } from '@/features/public-map/format';

/** Trucks that are well behind the plan, worst first. Renders nothing when none is late. */
export function LateTrucks({
  trucks,
  routeNames,
}: {
  trucks: PublicPosition[];
  routeNames: ReadonlyMap<string, string>;
}) {
  if (trucks.length === 0) {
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
      </ul>
    </section>
  );
}
