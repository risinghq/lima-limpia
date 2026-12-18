import type { Scorecard } from '@lima-garbage/api-types';
import { IconCalendarCheck, IconCircleCheck, IconMapPinOff, IconPercentage } from '@tabler/icons-react';
import type { Icon as TablerIcon } from '@tabler/icons-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCoverage } from '@/features/scorecard/format';

export function Totals({ totals }: { totals: Scorecard['totals'] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        icon={IconCalendarCheck}
        title="Recorridos completados"
        value={`${totals.completed_runs} de ${totals.planned_runs}`}
      />
      <Stat icon={IconCircleCheck} title="Recorridos atendidos" value={String(totals.served_runs)} />
      <Stat icon={IconPercentage} title="Cobertura media" value={formatCoverage(totals.mean_coverage)} />
      <Stat icon={IconMapPinOff} title="Paraderos sin atender" value={String(totals.missed_stops)} />
    </div>
  );
}

function Stat({ icon: Icon, title, value }: { icon: TablerIcon; title: string; value: string }) {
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
