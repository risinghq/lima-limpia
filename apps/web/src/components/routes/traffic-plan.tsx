import type { RouteTraffic } from '@lima-garbage/api-types';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatWeekday } from '@/features/route-proposals/format';

interface TrafficPlanProps {
  traffic: RouteTraffic;
}

/** What each scheduled day costs in traffic, and the start that saves the most. */
export function TrafficPlan({ traffic }: TrafficPlanProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Hora de salida</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Sin tráfico la ruta toma {Math.round(traffic.free_flow_minutes)} min. Con el tráfico de cada hora, estos son
          los tiempos esperados.
        </p>
        <ul className="divide-y text-sm">
          {traffic.days.map((day) => (
            <li key={day.day_of_week} className="flex items-center gap-3 py-2">
              <span className="w-24 capitalize">{formatWeekday(day.day_of_week)}</span>
              <span className="text-muted-foreground tabular-nums">
                {day.scheduled_start}: {Math.round(day.expected_minutes)} min
              </span>
              <span className="flex-1 text-end tabular-nums">
                {day.saving_minutes > 0
                  ? `Sal a las ${day.best_start}: ${Math.round(day.best_minutes)} min (${Math.round(day.saving_minutes)} menos)`
                  : 'Es la mejor hora'}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
