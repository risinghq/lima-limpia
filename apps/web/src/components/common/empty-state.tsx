import type { Icon as TablerIcon } from '@tabler/icons-react';

interface EmptyStateProps {
  icon: TablerIcon;
  title: string;
  description: string;
}

export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden={true} />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-balance">{title}</p>
        <p className="max-w-prose text-sm text-pretty text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
