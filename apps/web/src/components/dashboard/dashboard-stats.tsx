import { IconAlertTriangle, IconRoute, IconTruck, type Icon as TablerIcon } from '@tabler/icons-react';
import Link from 'next/link';

import { cn } from '@/lib/utils';

interface DashboardStatsProps {
  trucks: number;
  activeRoutes: number;
  openIssues: number;
}

interface Stat {
  label: string;
  value: number;
  href: string;
  icon: TablerIcon;
  tone: string;
}

export function DashboardStats({ trucks, activeRoutes, openIssues }: DashboardStatsProps) {
  const stats: Stat[] = [
    { label: 'Vehículos', value: trucks, href: '/trucks', icon: IconTruck, tone: 'text-primary' },
    { label: 'Rutas', value: activeRoutes, href: '/routes', icon: IconRoute, tone: 'text-success' },
    {
      label: 'Incidencias',
      value: openIssues,
      href: '/dashboard#incidencias',
      icon: IconAlertTriangle,
      tone: openIssues > 0 ? 'text-warning' : 'text-muted-foreground',
    },
  ];

  return (
    <dl className="grid grid-cols-3 divide-x overflow-hidden rounded-xl bg-card/90 shadow-overlay backdrop-blur">
      {stats.map((stat) => (
        <Link key={stat.label} href={stat.href} className="px-3 py-2.5 transition-colors hover:bg-muted/60">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <stat.icon className={cn('size-3.5', stat.tone)} aria-hidden="true" />
            {stat.label}
          </dt>
          <dd className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{stat.value}</dd>
        </Link>
      ))}
    </dl>
  );
}
