import type { IssueReportSummary, paths } from '@lima-garbage/api-types';

type CreateIssueType = paths['/api/admin/issues']['post']['requestBody']['content']['application/json']['type'];

export const issueTypeLabels: Record<IssueReportSummary['type'], string> = {
  missed_collection: 'Recojo no realizado',
  illegal_dumping: 'Basura arrojada en la calle',
  mechanical_failure: 'Falla mecánica',
  road_blocked: 'Vía bloqueada',
  truck_full: 'Camión lleno',
  other: 'Otro',
};

export const issueSourceLabels: Record<IssueReportSummary['source'], string> = {
  citizen: 'Vecino',
  driver: 'Chofer',
};

/** The types a staff member may file for a resident. */
export const citizenIssueTypes = [
  'missed_collection',
  'illegal_dumping',
  'other',
] as const satisfies readonly CreateIssueType[];
