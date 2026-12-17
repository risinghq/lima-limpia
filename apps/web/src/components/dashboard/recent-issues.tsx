import type { IssueReportSummary as Issue } from '@lima-garbage/api-types';
import { AlertTriangle, User, Wrench } from 'lucide-react';

import { AddIssueDialog } from '@/components/issues/add-issue-dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const sourceIcons: Record<Issue['source'], React.ElementType> = {
  citizen: User,
  driver: Wrench,
};

const sourceColors: Record<Issue['source'], string> = {
  citizen: 'bg-primary/10 text-primary',
  driver: 'bg-warning/10 text-warning',
};

export function RecentIssues({ issues }: { issues: Issue[] }) {
  return (
    <Card className="h-full">
      <CardHeader className="mb-4 flex flex-row items-center justify-between">
        <CardTitle>Incidencias recientes</CardTitle>
        <AddIssueDialog />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {issues.length > 0 ? (
            issues.map((issue) => {
              const Icon = sourceIcons[issue.source] || AlertTriangle;
              return (
                <div key={issue.id} className="flex items-start space-x-4">
                  <div
                    className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      sourceColors[issue.source]
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{issue.type.replaceAll('_', ' ')}</p>
                      <Badge variant="secondary" className="text-xs">
                        {issue.source}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{issue.description || 'No description provided.'}</p>
                    <p className="pt-1 text-xs text-muted-foreground">{new Date(issue.created_at).toLocaleString()}</p>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex h-100 items-center justify-center">
              <p className="text-center text-sm text-muted-foreground">No hay incidencias recientes.</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
