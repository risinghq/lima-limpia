import type { IssueReportSummary as Issue } from '@lima-garbage/api-types';
import { IconCircleCheck } from '@tabler/icons-react';

import { EmptyState } from '@/components/common/empty-state';
import { AddIssueDialog } from '@/components/issues/add-issue-dialog';
import { issueSourceLabels, issueTypeLabels } from '@/features/issues/labels';
import { cn } from '@/lib/utils';

const sourceDot: Record<Issue['source'], string> = {
  citizen: 'bg-primary',
  driver: 'bg-warning',
};

/** Staff read report times in Lima, whatever zone the server renders in. */
const reportedAt = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Lima',
});

export function RecentIssues({ issues }: { issues: Issue[] }) {
  return (
    <section
      id="incidencias"
      className="flex min-h-0 flex-col overflow-hidden rounded-xl bg-card/90 shadow-overlay backdrop-blur"
    >
      <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <h2 className="text-sm font-medium">Incidencias recientes</h2>
        <AddIssueDialog />
      </header>
      {issues.length > 0 ? (
        <ul className="flex-1 divide-y overflow-y-auto">
          {issues.map((issue) => (
            <li key={issue.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-[13px] font-medium">
                  <span className={cn('size-1.5 shrink-0 rounded-full', sourceDot[issue.source])} aria-hidden="true" />
                  {issueTypeLabels[issue.type]}
                </p>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {reportedAt.format(new Date(issue.created_at))}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[13px] break-words text-muted-foreground">
                {issue.description || 'Sin descripción'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{issueSourceLabels[issue.source]}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 items-center justify-center p-4">
          <EmptyState
            icon={IconCircleCheck}
            title="Sin incidencias recientes"
            description="Los reportes de vecinos y choferes aparecerán aquí."
          />
        </div>
      )}
    </section>
  );
}
