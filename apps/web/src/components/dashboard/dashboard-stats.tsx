import { AlertTriangle, Route, Truck, type LucideIcon } from 'lucide-react';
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
  icon: LucideIcon;
  tone: string;
}

export function DashboardStats({ trucks, activeRoutes, openIssues }: DashboardStatsProps) {
  const stats: Stat[] = [
    { label: 'Vehículos', value: trucks, href: '/trucks', icon: Truck, tone: 'text-primary' },
    { label: 'Rutas activas', value: activeRoutes, href: '/routes', icon: Route, tone: 'text-success' },
    {
      label: 'Incidencias abiertas',
      value: openIssues,
      href: '/dashboard#incidencias',
      icon: AlertTriangle,
      tone: openIssues > 0 ? 'text-warning' : 'text-muted-foreground',
    },
  ];

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {stats.map((stat) => (
        <Link
          key={stat.label}
          href={stat.href}
          className="group rounded-lg bg-card p-4 shadow-raised transition-shadow hover:shadow-raised-hover"
        >
          <div className="flex items-center justify-between">
            <dt className="text-[13px] text-muted-foreground">{stat.label}</dt>
            <stat.icon className={cn('size-4', stat.tone)} aria-hidden="true" />
          </div>
          <dd className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{stat.value}</dd>
        </Link>
      ))}
    </dl>
  );
}
