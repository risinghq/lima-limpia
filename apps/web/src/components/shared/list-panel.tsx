import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function ListPanel({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn('divide-y overflow-hidden rounded-lg bg-card shadow-raised', className)}>{children}</ul>;
}

export function EmptyPanel({ children }: { children: ReactNode }) {
  return <div className="rounded-lg bg-card shadow-raised">{children}</div>;
}

interface ListRowProps {
  title: string;
  subtitle?: string | null;
  trailing?: ReactNode;
}

export function ListRowContent({ title, subtitle, trailing }: ListRowProps) {
  return (
    <>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{title}</p>
        {subtitle ? <p className="truncate text-[13px] text-muted-foreground">{subtitle}</p> : null}
      </div>
      {trailing ? <div className="flex shrink-0 items-center gap-2">{trailing}</div> : null}
    </>
  );
}

export function ListRow(props: ListRowProps) {
  return (
    <li className="flex min-h-14 items-center justify-between gap-4 px-4 py-2.5">
      <ListRowContent {...props} />
    </li>
  );
}
