import type { Scorecard } from '@lima-garbage/api-types';
import { CalendarCheck, CircleCheck, MapPinOff, Percent } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCoverage } from '@/features/scorecard/format';

export function Totals({ totals }: { totals: Scorecard['totals'] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        icon={CalendarCheck}
        title="Recorridos completados"
        value={`${totals.completed_runs} de ${totals.planned_runs}`}
      />
      <Stat icon={CircleCheck} title="Recorridos atendidos" value={String(totals.served_runs)} />
      <Stat icon={Percent} title="Cobertura media" value={formatCoverage(totals.mean_coverage)} />
      <Stat icon={MapPinOff} title="Paraderos sin atender" value={String(totals.missed_stops)} />
    </div>
  );
}

function Stat({ icon: Icon, title, value }: { icon: LucideIcon; title: string; value: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden={true} />
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}
