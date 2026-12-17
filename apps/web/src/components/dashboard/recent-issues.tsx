import type { IssueReportSummary as Issue } from '@lima-garbage/api-types';
import { CircleCheck, User, Wrench } from 'lucide-react';

import { EmptyState } from '@/components/common/empty-state';
import { AddIssueDialog } from '@/components/issues/add-issue-dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { issueSourceLabels, issueTypeLabels } from '@/features/issues/labels';

const sourceIcons: Record<Issue['source'], React.ElementType> = {
  citizen: User,
  driver: Wrench,
};

const sourceColors: Record<Issue['source'], string> = {
  citizen: 'bg-primary/10 text-primary',
  driver: 'bg-warning/10 text-warning',
};

/** Staff read report times in Lima, whatever zone the server renders in. */
const reportedAt = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Lima',
});

export function RecentIssues({ issues }: { issues: Issue[] }) {
  return (
    <Card className="h-full">
      <CardHeader className="mb-4 flex flex-row items-center justify-between">
        <CardTitle>Incidencias recientes</CardTitle>
        <AddIssueDialog />
      </CardHeader>
      <CardContent>
        {issues.length > 0 ? (
          <div className="space-y-4">
            {issues.map((issue) => {
              const Icon = sourceIcons[issue.source];
              return (
                <div key={issue.id} className="flex items-start gap-4">
                  <div
                    className={`mt-1 flex size-8 shrink-0 items-center justify-center rounded-full ${sourceColors[issue.source]}`}
                  >
                    <Icon className="size-5" aria-hidden={true} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{issueTypeLabels[issue.type]}</p>
                      <Badge variant="secondary" className="text-xs">
                        {issueSourceLabels[issue.source]}
                      </Badge>
                    </div>
                    <p className="text-sm break-words text-muted-foreground">
                      {issue.description || 'Sin descripción'}
                    </p>
                    <p className="pt-1 text-xs text-muted-foreground tabular-nums">
                      {reportedAt.format(new Date(issue.created_at))}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={CircleCheck}
            title="Sin incidencias recientes"
            description="Los reportes de vecinos y choferes aparecerán aquí."
          />
        )}
      </CardContent>
    </Card>
  );
}
