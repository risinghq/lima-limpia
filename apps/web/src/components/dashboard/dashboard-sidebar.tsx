'use client';

import type { AuthUser } from '@lima-garbage/api-types';
import {
  IconBuilding,
  IconClipboardCheck,
  IconLayoutDashboard,
  IconLogout,
  IconMapPin,
  IconMenu2,
  IconSelector,
  IconSettings,
  IconTruck,
  IconUsers,
  type Icon as TablerIcon,
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { Logo } from '@/components/common/logo';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { signOut } from '@/features/auth/actions';
import { cn } from '@/lib/utils';

interface NavItem {
  name: string;
  href: string;
  icon: TablerIcon;
  roles?: ('admin' | 'owner')[];
}

const operations: NavItem[] = [
  { name: 'Inicio', href: '/dashboard', icon: IconLayoutDashboard },
  { name: 'Rutas', href: '/routes', icon: IconMapPin },
  { name: 'Vehículos', href: '/trucks', icon: IconTruck },
  { name: 'Conductores', href: '/drivers', icon: IconUsers },
];

const oversight: NavItem[] = [{ name: 'Cumplimiento', href: '/scorecard', icon: IconClipboardCheck }];

const districtItem: NavItem = { name: 'Distritos', href: '/metropolitan', icon: IconBuilding };

const admin: NavItem[] = [{ name: 'Configuración', href: '/settings', icon: IconSettings, roles: ['admin', 'owner'] }];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavGroup({
  label,
  items,
  pathname,
  onNavigate,
}: {
  label: string;
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <div className="space-y-0.5">
      <p className="px-2 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium transition-colors',
              active
                ? 'bg-card text-foreground shadow-raised'
                : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground',
            )}
          >
            <item.icon className={cn('size-4', active && 'text-primary')} aria-hidden="true" />
            {item.name}
          </Link>
        );
      })}
    </div>
  );
}

function UserMenu({ user }: { user: AuthUser }) {
  if (!user) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full cursor-pointer items-center gap-2.5 rounded-md p-2 text-left transition-colors outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-foreground">
          {user.name?.[0]?.toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </span>
        <IconSelector className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => signOut()}>
          <IconLogout className="size-4" aria-hidden="true" />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface DashboardSidebarProps {
  user: AuthUser;
  memberRoles: string[];
  showDistricts: boolean;
}

export function DashboardSidebar({ user, memberRoles, showDistricts }: DashboardSidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const allowed = (items: NavItem[]) =>
    items.filter((item) => !item.roles || item.roles.some((role) => memberRoles.includes(role)));
  const groups = [
    { label: 'Operación', items: operations },
    { label: 'Supervisión', items: [...oversight, ...(showDistricts ? [districtItem] : [])] },
    { label: 'Cuenta', items: allowed(admin) },
  ];

  const content = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center px-4">
        <Link href="/dashboard" onClick={onNavigate} className="flex h-8 items-center gap-2">
          <Logo className="size-5" />
          <span className="text-sm font-semibold tracking-tight">Lima Limpia</span>
        </Link>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label="Principal">
        {groups.map((group) => (
          <NavGroup key={group.label} {...group} pathname={pathname} onNavigate={onNavigate} />
        ))}
      </nav>
      <div className="border-t p-2">
        <UserMenu user={user} />
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-56 border-r bg-muted lg:block">{content()}</aside>

      <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            aria-label="Abrir menú"
            className="flex size-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
          >
            <IconMenu2 className="size-5" aria-hidden="true" />
          </SheetTrigger>
          <SheetContent side="left" className="w-64 bg-muted p-0">
            <SheetTitle className="sr-only">Menú</SheetTitle>
            <SheetDescription className="sr-only">Navegación principal</SheetDescription>
            {content(() => setOpen(false))}
          </SheetContent>
        </Sheet>
        <Logo className="size-5" />
        <span className="text-sm font-semibold tracking-tight">Lima Limpia</span>
      </header>
    </>
  );
}
