import Link from 'next/link';

import { Logo } from '@/components/common/logo';

export interface NavLink {
  href: string;
  label: string;
}

export interface NavigationProps {
  navLinks?: readonly NavLink[];
  showAuth?: boolean;
}

export function Navigation({ navLinks, showAuth = true }: NavigationProps) {
  return (
    <nav className="fixed inset-x-0 top-0 z-50 h-14 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1100px] items-center justify-between px-6">
        <Link href="/" className="flex h-8 items-center gap-2 text-[15px] font-semibold text-foreground">
          <Logo className="size-5" />
          Lima Limpia
        </Link>

        {navLinks && navLinks.length > 0 ? (
          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex h-8 items-center rounded-md px-3 text-[13px] text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </div>
        ) : null}

        {showAuth ? (
          <Link
            href="/signin"
            className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground transition-[background-color,scale] duration-150 ease-out-quad hover:bg-primary/90 active:scale-[0.97]"
          >
            Ingresar
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
